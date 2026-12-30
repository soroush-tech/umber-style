import { act, render } from '@testing-library/react'
import { createElement, type ElementType, type ReactNode, useEffect, useState } from 'react'
import { View } from 'react-native'
import * as library from 'react-native-reanimated'
import { at, keyframes, state } from '@umber-style/core'
import { useLayoutTransition } from '@umber-style/motion/react-native/layout'
import { animated } from '../animated'
import { createStyle } from '../style'
import { isMotionKey } from './toNativeStyle'

// What a render does to a component that animates, counted with no device, for each way of writing motion
// (docs/react-native.md, "What a render does to an animation"). What the library would start over, read
// from react-native-reanimated 4.9.0 in node_modules:
// - a view that mounts again: every animation of it starts over;
// - `animationName`: a keyframes rule is told from another by its name, which each rule gets when
//   `css.keyframes` makes it, and the settings by value
//   (`src/css/native/managers/CSSAnimationsManager.ts`), so a new object that says the same starts nothing;
// - a transition runs for a property whose value is not equal by value to the one before
//   (`src/css/native/managers/CSSTransitionsManager.ts`), whatever object holds the settings;
// - `layout` is compared by identity (`src/createAnimatedComponent/AnimatedComponent.native.tsx`,
//   `_configureLayoutAnimation`).

/** A layout transition that records what it is given: that of the library's mock records nothing. */
const LinearTransition = vi.hoisted(() => ({
  duration(duration: number) {
    const made = {
      duration,
      easing: () => made,
      delay: () => made,
    }
    return made
  },
}))

// The library's official mock, but for the animated form of a component: the mock gives the component
// itself, which would hide that the element type changes and the view mounts again.
vi.mock('react-native-reanimated', async (importOriginal) => {
  const mock = await importOriginal<typeof library>()
  return {
    ...mock,
    LinearTransition,
    createAnimatedComponent: (component: ElementType) =>
      function Animated(props: Record<string, unknown>) {
        return createElement(component, { ...props, isAnimatedForm: true })
      },
  }
})

type Props = Record<string, unknown>

/** What the host view was given and how often it was mounted. */
interface Log {
  mounts: number
  unmounts: number
  received: Props[]
}

/** A stand-in for a native view that counts. */
function createHost() {
  const log: Log = { mounts: 0, unmounts: 0, received: [] }
  function Host(props: Props) {
    useEffect(() => {
      log.mounts += 1
      return () => {
        log.unmounts += 1
      }
    }, [])
    log.received.push(props)
    return null
  }
  return { Host, log }
}

/**
 * The counts of the renders a host saw. `objects` is the distinct objects that held motion (the style
 * entries with an animation or transition key, and `layout`), by identity; `values` is the distinct things
 * they said, by value, with a keyframes rule told apart by its name.
 */
function count({ mounts, unmounts, received }: Log): string {
  const objects = new Set<unknown>()
  const values = new Set<string>()
  for (const { style, layout } of received) {
    const holders = [style]
      .flat(Infinity)
      .filter((entry) => !!entry && Object.keys(entry as object).some(isMotionKey))
    const keys = holders.flatMap((entry) =>
      Object.entries(entry as object).filter(([key]) => isMotionKey(key))
    )
    for (const holder of holders) objects.add(holder)
    if (layout) objects.add(layout)
    if (keys.length > 0 || layout) values.add(JSON.stringify([Object.fromEntries(keys), layout]))
  }
  const form = received.at(-1)!.isAnimatedForm ? 'animated' : 'plain'
  return `${mounts}/${unmounts} mounts, ${objects.size} objects, ${values.size} values, ${received.length} renders, ${form}`
}

const light = { ink: '#000000' }
const dark = { ink: '#ffffff' }
const pulse = keyframes({ '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.4 } }, { label: 'pulse' })
const animation = `${pulse} 1s infinite`
const transition = 'opacity 150ms'
/** A transition in the library's own form, which translating leaves as it is. */
const rawTransition = { transitionProperty: 'opacity', transitionDuration: 150 }

/** The props the parent is given: `label` is read by no style, `busy` by the styles that read a prop. */
interface Given {
  label: string
  busy: boolean
}

type Screen = (given: Given) => ReactNode

/** One way of writing motion, made anew for each row: whether a component animates is kept on it. */
interface Way {
  /** The component under the providers: it renders the styled component whose host is counted. */
  Screen: Screen
  /** What happens after the first render, before the renders that are counted. */
  arrange?: () => void
}

type Styling = ReturnType<typeof createStyle<typeof light>>
type MakeWay = (style: Styling, Host: (props: Props) => null) => Way

/** A way whose component is given the same `style` in every render of it, and nothing else. */
const fromStyled =
  (make: (style: Styling, Host: (props: Props) => null) => ElementType): MakeWay =>
  (style, Host) => {
    const Box = make(style, Host)
    return { Screen: ({ label, busy }) => <Box testID={label} busy={busy} /> }
  }

/** A way that gives a styled component with `styles` the props that `readProps` makes. */
const withProps =
  (styles: object, readProps: (given: Given) => Props): MakeWay =>
  ({ styled }, Host) => {
    const Box = styled(Host)(styles)
    return { Screen: (given) => createElement(Box, readProps(given)) }
  }

const ways: Record<string, MakeWay> = {
  'a. an animation in an object style': fromStyled(({ styled }, Host) =>
    styled(Host)({ animation })
  ),

  'b. a transition in an object style': fromStyled(({ styled }, Host) =>
    styled(Host)({ transition })
  ),

  'c. a sheet entry in style, on a component that animates': (style, Host) => {
    const sheet = style.StyleSheet.create({ card: { animation } })
    return withProps({ transitionProperty: 'opacity' }, () => ({ style: sheet.card }))(style, Host)
  },

  'c. a sheet entry in style, on a component with no motion of its own': (style, Host) => {
    const sheet = style.StyleSheet.create({ card: { animation } })
    return withProps({ flex: 1 }, () => ({ style: sheet.card }))(style, Host)
  },

  'd. a useStyle entry of a sheet of the theme': ({ styled, StyleSheet, useStyle }, Host) => {
    const sheet = StyleSheet.create((theme) => ({ card: { color: theme?.ink, animation } }))
    const Box = styled(Host)({ transitionProperty: 'opacity' })
    return { Screen: ({ label }) => <Box testID={label} style={useStyle(sheet).card} /> }
  },

  'e. one object in the style prop': (style, Host) => {
    const own = { ...rawTransition }
    return withProps({ transitionProperty: 'opacity' }, () => ({ style: own }))(style, Host)
  },

  'e. a new object in the style prop in each render': withProps(
    { transitionProperty: 'opacity' },
    ({ label }) => ({ testID: label, style: { ...rawTransition } })
  ),

  'e. the style prop, on a component with no motion of its own': withProps({ flex: 1 }, () => ({
    style: { ...rawTransition },
  })),

  'e. the style prop, given motion for some props only': withProps({ flex: 1 }, ({ busy }) => ({
    style: busy ? { ...rawTransition } : undefined,
    busy,
  })),

  'f. a function style that always returns motion': fromStyled(({ styled }, Host) =>
    styled(Host)(({ theme, busy }: { theme?: typeof light; busy?: boolean }) => ({
      color: theme?.ink,
      opacity: busy ? 0.5 : 1,
      animation,
    }))
  ),

  'f. a function style that returns motion for some props': fromStyled(({ styled }, Host) =>
    styled(Host)(({ theme, busy }: { theme?: typeof light; busy?: boolean }) => ({
      color: theme?.ink,
      ...(busy && { animation }),
    }))
  ),

  'f. the same, with a transitionProperty in an object style': fromStyled(({ styled }, Host) =>
    styled(Host)(
      { transitionProperty: 'opacity' },
      ({ theme, busy }: { theme?: typeof light; busy?: boolean }) => ({
        color: theme?.ink,
        ...(busy && { animation }),
      })
    )
  ),

  'f. a function style, after another instance started to animate': ({ styled }, Host) => {
    const Box = styled(Host)(({ theme, busy }: { theme?: typeof light; busy?: boolean }) => ({
      color: theme?.ink,
      ...(busy && { animation }),
    }))
    return {
      Screen: ({ label, busy }) => <Box testID={label} busy={busy} />,
      // Another instance, somewhere else in the app, is the first to return motion.
      arrange: () => render(<Box busy />).unmount(),
    }
  },

  'g. useLayoutTransition': ({ styled }, Host) => {
    const Box = styled(Host)({ flex: 1 })
    return {
      Screen: ({ label }) => <Box testID={label} {...useLayoutTransition({ duration: 200 })} />,
    }
  },

  'g. useLayoutTransition, given for some props only': ({ styled }, Host) => {
    const Box = styled(Host)({ flex: 1 })
    return {
      Screen: ({ label, busy }) => {
        const layout = useLayoutTransition({ duration: 200 })
        return <Box testID={label} {...(busy ? layout : undefined)} />
      },
    }
  },

  'h. a styled component over one that animates': fromStyled(({ styled }, Host) =>
    styled(styled(Host)({ animation }))({ flex: 1 })
  ),

  'h. a function style over a styled component with one': fromStyled(({ styled }, Host) =>
    styled(styled(Host)(() => ({ animation })))(({ theme }: { theme?: typeof light }) => ({
      color: theme?.ink,
    }))
  ),

  'h. as, on a built-in component with an object style that animates': ({ styled }, Host) => {
    const Box = styled(View)({ animation })
    return { Screen: ({ label }) => <Box testID={label} as={Host} /> }
  },
}

/** The kinds of render: each is two renders after the first, there and back. */
type Kind = 'same props' | 'another prop' | 'the prop a style reads' | 'parent render' | 'theme'

/** Mounts `way` under a parent and a theme provider, does the two renders of `kind`, and counts. */
function run(way: string, kind: Kind): string {
  const style = createStyle(light, { animated })
  const { Host, log } = createHost()
  const { Screen, arrange } = ways[way](style, Host)
  const setters = { theme: (_theme: typeof light) => {}, tick: () => {} }
  function Parent(given: Given) {
    const [, setTick] = useState(0)
    setters.tick = () => setTick((tick) => tick + 1)
    return createElement(Screen, given)
  }
  // The provider holds the theme: a change of it renders the children it was given only where one reads it.
  function Themed({ children }: { children: ReactNode }) {
    const [theme, setTheme] = useState(light)
    setters.theme = setTheme
    return <style.ThemeProvider theme={theme}>{children}</style.ThemeProvider>
  }
  const tree = (label: string, busy: boolean) => (
    <Themed>
      <Parent label={label} busy={busy} />
    </Themed>
  )
  const view = render(tree('a', false))
  if (arrange) {
    const before = log.received.length
    const { mounts, unmounts } = log
    arrange()
    Object.assign(log, { mounts, unmounts, received: log.received.slice(0, before) })
  }
  const renders: Record<Kind, readonly (() => void)[]> = {
    'same props': [false, false].map(() => () => view.rerender(tree('a', false))),
    'another prop': ['b', 'c'].map((label) => () => view.rerender(tree(label, false))),
    'the prop a style reads': [true, false].map((busy) => () => view.rerender(tree('a', busy))),
    'parent render': [1, 2].map(() => () => act(() => setters.tick())),
    theme: [dark, light].map((theme) => () => act(() => setters.theme(theme))),
  }
  for (const next of renders[kind]) next()
  const counts = count(log)
  view.unmount()
  return counts
}

/** `[way, kind, counts]`: what a render does, way by way. */
type Row = readonly [string, Kind, string]

/** The rows of one way whose counts are the same for every kind of render but those of `but`. */
function rows(way: string, counts: string, but: Partial<Record<Kind, string>> = {}): Row[] {
  const kinds: Kind[] = [
    'same props',
    'another prop',
    'the prop a style reads',
    'parent render',
    'theme',
  ]
  return kinds.map((kind) => [way, kind, but[kind] ?? counts])
}

const STILL = '1/0 mounts, 1 objects, 1 values, 3 renders, animated'
/** Two objects hold motion: an entry of the component and the one given in `style`, the same ones each render. */
const TWO = '1/0 mounts, 2 objects, 1 values, 3 renders, animated'
/** The same value in a new object each render, which the library compares by value: nothing starts over. */
const REMADE = '1/0 mounts, 3 objects, 1 values, 3 renders, animated'
/** A component that reads no theme does not render when the provider changes it. */
const UNREAD = '1/0 mounts, 1 objects, 1 values, 1 renders, animated'

beforeAll(() => {
  // The warning about a function style that starts an animation is the subject of animated.test.tsx.
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('what a render does to a component that animates', () => {
  it.each<Row>([
    ...rows('a. an animation in an object style', STILL, { theme: UNREAD }),
    ...rows('b. a transition in an object style', STILL, { theme: UNREAD }),
    ...rows('c. a sheet entry in style, on a component that animates', TWO, {
      theme: '1/0 mounts, 2 objects, 1 values, 1 renders, animated',
    }),
    // Motion in `style` makes the instance animated from its first render, as motion in the styles does.
    ...rows(
      'c. a sheet entry in style, on a component with no motion of its own',
      '1/0 mounts, 1 objects, 1 values, 3 renders, animated',
      { theme: UNREAD }
    ),
    ...rows('d. a useStyle entry of a sheet of the theme', TWO, {
      // A sheet of the theme is made once for each theme object: new entries, the same keyframes rule.
      theme: '1/0 mounts, 3 objects, 1 values, 3 renders, animated',
    }),
    ...rows('e. one object in the style prop', TWO, {
      theme: '1/0 mounts, 2 objects, 1 values, 1 renders, animated',
    }),
    ...rows(
      'e. a new object in the style prop in each render',
      '1/0 mounts, 4 objects, 1 values, 3 renders, animated',
      { theme: '1/0 mounts, 2 objects, 1 values, 1 renders, animated' }
    ),
    ...rows(
      'e. the style prop, on a component with no motion of its own',
      '1/0 mounts, 3 objects, 1 values, 3 renders, animated',
      { theme: UNREAD }
    ),
    // One mount more than the first where motion first appears later, and none after that.
    ...rows(
      'e. the style prop, given motion for some props only',
      '1/0 mounts, 0 objects, 0 values, 3 renders, plain',
      {
        'the prop a style reads': '2/1 mounts, 1 objects, 1 values, 3 renders, animated',
        theme: '1/0 mounts, 0 objects, 0 values, 1 renders, plain',
      }
    ),
    ...rows('f. a function style that always returns motion', REMADE),
    // Documented: the element becomes the animated one and mounts again, once, when a render first
    // returns motion, and a warning says so. The animation stops and starts as the props say.
    ...rows(
      'f. a function style that returns motion for some props',
      '1/0 mounts, 0 objects, 0 values, 3 renders, plain',
      { 'the prop a style reads': '2/1 mounts, 1 objects, 1 values, 3 renders, animated' }
    ),
    ...rows('f. the same, with a transitionProperty in an object style', STILL, {
      'the prop a style reads': '1/0 mounts, 2 objects, 2 values, 3 renders, animated',
    }),
    // Each instance keeps its own form: one that never returns motion is not mounted again because
    // another one started.
    ...rows(
      'f. a function style, after another instance started to animate',
      '1/0 mounts, 0 objects, 0 values, 3 renders, plain',
      { 'the prop a style reads': '2/1 mounts, 1 objects, 1 values, 3 renders, animated' }
    ),
    ...rows('g. useLayoutTransition', STILL, { theme: UNREAD }),
    // Once given a layout the component keeps its animated form: one mount more than the first.
    ...rows(
      'g. useLayoutTransition, given for some props only',
      '1/0 mounts, 0 objects, 0 values, 3 renders, plain',
      {
        'the prop a style reads': '2/1 mounts, 1 objects, 1 values, 3 renders, animated',
        theme: '1/0 mounts, 0 objects, 0 values, 1 renders, plain',
      }
    ),
    ...rows('h. a styled component over one that animates', STILL, { theme: UNREAD }),
    ...rows('h. a function style over a styled component with one', REMADE),
    ...rows('h. as, on a built-in component with an object style that animates', STILL, {
      theme: UNREAD,
    }),
  ])('%s | %s: %s', (way, kind, counts) => {
    expect(run(way, kind)).toBe(counts)
  })
})

describe('which instances of a component render the animated form', () => {
  /** A component whose function style returns motion while `busy` is set, over a host that says its form. */
  function make(name?: string) {
    const { styled } = createStyle(light, { animated })
    const mounts: string[] = []
    const forms: Record<string, unknown> = {}
    function Host({ testID, isAnimatedForm, onHoverIn, style }: Props) {
      useEffect(() => void mounts.push(testID as string), [testID])
      forms[testID as string] = isAnimatedForm ? 'animated' : 'plain'
      hosts[testID as string] = { onHoverIn: onHoverIn as () => void, style }
      return null
    }
    const hosts: Record<string, { onHoverIn: () => void; style: unknown }> = {}
    const Box = styled(Host, { name })<{ busy?: boolean; testID: string }>(
      { opacity: 1, ...at(state('hovered'), { opacity: 0.5 }) },
      ({ busy }) => ({ ...(busy && { animation }) })
    )
    return { Box, mounts, forms, hosts }
  }

  it('leaves an instance that never animates as it is, and starts the ones mounted later animated', () => {
    const { Box, mounts, forms } = make()
    const tree = (busy: boolean, hasLater: boolean) => (
      <>
        <Box testID="idle" />
        <Box testID="busy" busy={busy} />
        {hasLater && <Box testID="later" />}
      </>
    )
    const view = render(tree(false, false))
    view.rerender(tree(true, false))
    view.rerender(tree(true, true))
    view.rerender(tree(false, true))
    expect(forms).toEqual({ idle: 'plain', busy: 'animated', later: 'animated' })
    expect(mounts).toEqual(['idle', 'busy', 'busy', 'later'])
    view.unmount()
  })

  it('keeps the hover of an instance when its form changes', () => {
    const { Box, mounts, hosts } = make()
    const view = render(<Box testID="card" />)
    act(() => hosts.card.onHoverIn())
    view.rerender(<Box testID="card" busy />)
    expect(mounts).toEqual(['card', 'card'])
    expect([hosts.card.style].flat(Infinity)).toContainEqual({ opacity: 0.5 })
    view.unmount()
  })

  it('warns only when a mounted instance changes its form', () => {
    const warn = vi.mocked(console.warn)
    warn.mockClear()
    const fromStart = make('FromStart')
    const view = render(<fromStart.Box testID="card" busy />)
    view.rerender(<fromStart.Box testID="card" />)
    render(<fromStart.Box testID="other" />).unmount()
    view.unmount()
    expect(warn).not.toHaveBeenCalled()
    const late = make('Late')
    const next = render(<late.Box testID="card" />)
    next.rerender(<late.Box testID="card" busy />)
    expect(warn.mock.calls).toEqual([[expect.stringContaining('mounted again once')]])
    next.unmount()
  })
})
