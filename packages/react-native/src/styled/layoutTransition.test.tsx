import { act, render } from '@testing-library/react'
import { createElement } from 'react'
import { Pressable, Text, View } from 'react-native'
import isPropValid from '@umber-style/is-prop-valid/react-native'
import * as library from 'react-native-reanimated'
import { at, state } from '@umber-style/core'
import { resetForTests } from '@umber-style/core/testing'
import { useLayoutTransition } from '@umber-style/motion/react-native/layout'
import { platform } from '../../vitest.react-native'
import { animated } from '../animated'
import { createStyle } from '../style'
import { createDefaultStyle } from '../style/defaultStyle'
import type { AnimatedDriver } from '../types'

/** A stand-in for `Animated.View`, which the library's own entry exports as a property of its default. */
const AnimatedView = vi.hoisted(() => {
  const calls: Record<string, unknown>[] = []
  return Object.assign(
    (props: Record<string, unknown>) => {
      calls.push(props)
      return null
    },
    { calls }
  )
})

/** A layout transition that records what it is given: that of the library's mock records nothing. */
const LinearTransition = vi.hoisted(() => ({
  duration(duration: number) {
    const made = {
      given: { duration } as { duration: number; easing?: unknown; delay?: number },
      easing(easing: (t: number) => number) {
        made.given.easing = easing
        return made
      },
      delay(delay: number) {
        made.given.delay = delay
        return made
      },
    }
    return made
  },
}))

// The library's official mock (see vitest.config.ts), with a spy on the function that wraps a component.
vi.mock('react-native-reanimated', async (importOriginal) => {
  const mock = await importOriginal<typeof library>()
  return {
    ...mock,
    LinearTransition,
    default: { View: AnimatedView },
    createAnimatedComponent: vi.fn(mock.createAnimatedComponent),
  }
})

const createAnimatedComponent = vi.mocked(library.createAnimatedComponent)
const theme = {}

type Props = Record<string, unknown>

/** A stand-in for a native component: it records the props it gets. */
function createStandIn() {
  const calls: Props[] = []
  const View = (props: Props) => {
    calls.push(props)
    return createElement('view')
  }
  return { View, calls }
}

afterEach(() => {
  platform.forgetPressables()
  createAnimatedComponent.mockClear()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

/** The `layout` the hook gives now. Optional, so that where there is none it warns about nothing. */
function readLayout() {
  let layout: unknown
  function Screen() {
    layout = useLayoutTransition({ duration: 200, delay: 50, isOptional: true }).layout
    return null
  }
  render(<Screen />)
  return layout
}

/** A second driver, told from `animated` by what its transition says. */
const otherDriver: AnimatedDriver = {
  ...animated,
  layoutTransition: () => ({ from: 'other' }),
}

// Every test starts after `resetForTests` (vitest.setup.ts), so none sees a driver of another.
describe('the driver of useLayoutTransition', () => {
  it('is none before any styling has the animated entry, so the component stays as it is', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View)({ width: 64 })
    let given: object = {}
    function Screen() {
      given = useLayoutTransition({ duration: 200 })
      return <Box {...given} />
    }
    render(<Screen />)
    expect(given).toEqual({})
    expect(calls.at(-1)!.layout).toBeUndefined()
    expect(createAnimatedComponent).not.toHaveBeenCalled()
    expect(warn.mock.calls.flat()).toEqual([
      expect.stringContaining('no animation driver is configured'),
    ])
  })

  it('comes from configure at once, before the default style is used', () => {
    createDefaultStyle().configure({ animated })
    expect(readLayout()).toMatchObject({
      given: { duration: 200, delay: 50, easing: expect.any(Function) },
    })
  })

  it('comes from createStyle where configure gave none, which does not switch it off', () => {
    createStyle(theme, { animated: otherDriver })
    createDefaultStyle().configure({ remBase: 10 })
    createStyle(theme)
    expect(readLayout()).toMatchObject({ from: 'other' })
  })

  it('is that of configure where createStyle was given another', () => {
    const style = createDefaultStyle()
    style.configure({ animated: otherDriver })
    createStyle(theme, { animated })
    expect(readLayout()).toMatchObject({ from: 'other' })
  })

  it('is forgotten by resetForTests, from configure and from createStyle', () => {
    createStyle(theme, { animated })
    createDefaultStyle().configure({ animated })
    resetForTests()
    expect(readLayout()).toBeUndefined()
    createDefaultStyle().configure({})
    expect(readLayout()).toBeUndefined()
  })

  it('goes with the options that a second configure replaces in development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const style = createDefaultStyle()
    style.configure({ animated })
    style.configure({})
    expect(readLayout()).toBeUndefined()
  })

  it('does not come from a second configure that production ignores', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const style = createDefaultStyle()
    style.configure({})
    style.configure({ animated })
    expect(readLayout()).toBeUndefined()
  })
})

// The warning is made once for the program.
describe('the layout of useLayoutTransition on a component of a styling without the animated entry', () => {
  it('says nothing where the animation is optional', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    createStyle(theme, { animated })
    const { styled } = createStyle(theme)
    const { View } = createStandIn()
    const Box = styled(View)({ width: 64 })
    function Screen() {
      return <Box {...useLayoutTransition({ duration: 200, isOptional: true })} />
    }
    render(<Screen />)
    expect(warn).not.toHaveBeenCalled()
    expect(createAnimatedComponent).not.toHaveBeenCalled()
  })

  it('leaves the component as it is, and warns once in development and not in production', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    createStyle(theme, { animated })
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View)({ width: 64 })
    let layout: unknown
    function Screen() {
      const props = useLayoutTransition({ duration: 200 })
      layout = props.layout
      return (
        <>
          <Box {...props} />
          <Box {...props} />
        </>
      )
    }
    vi.stubEnv('NODE_ENV', 'production')
    render(<Screen />)
    expect(warn).not.toHaveBeenCalled()
    vi.unstubAllEnvs()
    render(<Screen />)
    render(<Screen />)
    expect(warn.mock.calls).toEqual([
      [
        "@umber-style/react-native: the layout of useLayoutTransition() does not animate: the animated entry is not on, so a size changes at once. With react-native-reanimated installed, import { animated } from '@umber-style/react-native/animated' and pass it: createStyle(theme, { animated }) or configure({ animated }).",
      ],
    ])
    expect(createAnimatedComponent).not.toHaveBeenCalled()
    expect(calls.at(-1)!.layout).toBe(layout)
  })
})

describe('a styled component given the layout of useLayoutTransition', () => {
  it('renders the animated form of its component and passes layout through, on a rail and on what it moves', () => {
    const { styled } = createStyle(theme, { animated })
    const { View, calls } = createStandIn()
    const Rail = styled(View)(({ isCollapsed }: { isCollapsed?: boolean }) => ({
      width: isCollapsed ? 64 : 240,
    }))
    const Main = styled(View)({ flex: 1 })
    let layout: unknown
    function Screen({ isCollapsed }: { isCollapsed?: boolean }) {
      const props = useLayoutTransition({ duration: 200 })
      layout = props.layout
      return (
        <>
          <Rail isCollapsed={isCollapsed} {...props} />
          <Main {...props} />
        </>
      )
    }
    const { rerender } = render(<Screen />)
    rerender(<Screen isCollapsed />)
    expect(createAnimatedComponent.mock.calls).toEqual([[View]])
    expect(calls.map((call) => call.layout)).toEqual([layout, layout, layout, layout])
    expect(calls.map((call) => call.style)).toEqual([
      [{ width: 240 }],
      [{ flex: 1 }],
      [{ width: 64 }],
      [{ flex: 1 }],
    ])
  })

  it('is not wrapped for a layout without the mark, or for one its filter drops', () => {
    const { styled } = createStyle(theme, { animated })
    const { View, calls } = createStandIn()
    const Plain = styled(View)({ flex: 1 })
    const Filtered = styled(View, { shouldForwardProp: (name) => name !== 'layout' })({ flex: 1 })
    function Screen() {
      const props = useLayoutTransition({ duration: 200 })
      return (
        <>
          <Plain layout={{}} />
          <Plain layout="none" />
          <Plain layout={null} />
          <Filtered {...props} />
        </>
      )
    }
    render(<Screen />)
    expect(createAnimatedComponent).not.toHaveBeenCalled()
    expect(calls.at(-1)!.layout).toBeUndefined()
  })

  describe('under another name (the option prop)', () => {
    /** What `createAnimatedComponent` makes of the next component it is given: it records the props. */
    function recordAnimated() {
      const calls: Props[] = []
      createAnimatedComponent.mockImplementationOnce((() => (props: Props) => {
        calls.push(props)
        return null
      }) as never)
      return calls
    }

    function useTransition() {
      return useLayoutTransition({ duration: 200, prop: 'layoutTransition' })
    }

    it('gives a built-in component the value as layout, and its styles keep its own layout prop', () => {
      const { styled } = createStyle(theme, { animated })
      const calls = recordAnimated()
      // The binding reads the value before the filter, so no filter has to let the name through.
      const Frame = styled(View, { shouldForwardProp: isPropValid })(
        ({ layout }: { layout?: string }) => ({ width: layout === 'page' ? 240 : 64 })
      )
      let value: unknown
      function Screen() {
        const props = useTransition()
        value = props.layoutTransition
        return <Frame layout="page" {...props} />
      }
      render(<Screen />)
      expect(createAnimatedComponent.mock.calls).toEqual([[View]])
      expect(calls[0].layout).toBe(value)
      expect(calls[0].style).toEqual([{ width: 240 }])
      expect(calls[0]).not.toHaveProperty('layoutTransition')
    })

    it('passes it on under its name through a component of the app, which keeps its layout prop', () => {
      const { styled } = createStyle(theme, { animated })
      const calls = recordAnimated()
      // `Text`, not `View`: the driver keeps the animated form it made of a component for the program.
      const Box = styled(Text)({ flex: 1 })
      const given: Props[] = []
      function Card(props: Props) {
        given.push(props)
        const { layout: _layout, ...rest } = props
        return <Box {...rest} />
      }
      const Page = styled(Card, { shouldForwardProp: isPropValid })({ width: 64 })
      let value: unknown
      function Screen() {
        const props = useTransition()
        value = props.layoutTransition
        return <Page layout="page" {...props} />
      }
      render(<Screen />)
      expect(given[0].layout).toBe('page')
      expect(given[0].layoutTransition).toBe(value)
      // Only the built-in component inside is wrapped.
      expect(createAnimatedComponent.mock.calls).toEqual([[Text]])
      expect(calls[0].layout).toBe(value)
      expect(calls[0]).not.toHaveProperty('layoutTransition')
    })

    it('gives an animated component of the library the value as layout, with no wrapper', () => {
      const { styled } = createStyle(theme, { animated })
      const Box = styled(AnimatedView)({ width: 64 })
      let value: unknown
      function Screen() {
        const props = useTransition()
        value = props.layoutTransition
        return <Box {...props} />
      }
      AnimatedView.calls.length = 0
      render(<Screen />)
      expect(createAnimatedComponent).not.toHaveBeenCalled()
      expect(AnimatedView.calls[0].layout).toBe(value)
      expect(AnimatedView.calls[0]).not.toHaveProperty('layoutTransition')
    })

    it('leaves the name to a component of the app in a styling without the animated entry', () => {
      createStyle(theme, { animated })
      const { styled } = createStyle(theme)
      const { View: Card, calls } = createStandIn()
      const Box = styled(Card)({ width: 64 })
      function Screen() {
        return <Box layout="page" {...useTransition()} />
      }
      render(<Screen />)
      expect(calls[0].layout).toBe('page')
      expect(calls[0].layoutTransition).toHaveProperty('given')
    })
  })

  it('does not wrap an animated component of the library again', () => {
    const { styled } = createStyle(theme, { animated })
    const Box = styled(AnimatedView)({ width: 64 })
    function Screen() {
      return <Box {...useLayoutTransition({ duration: 200 })} />
    }
    render(<Screen />)
    expect(library.default.View).toBe(AnimatedView)
    expect(createAnimatedComponent).not.toHaveBeenCalled()
  })

  it('gives a Pressable that names pressed a list, and its press is not followed, as for a live value', () => {
    const { styled } = createStyle(theme, { animated })
    const Button = styled(Pressable)({ opacity: 1, ...at(state('pressed'), { opacity: 0.7 }) })
    function Screen() {
      return <Button testID="moving" {...useLayoutTransition({ duration: 200 })} />
    }
    render(<Screen />)
    expect(createAnimatedComponent.mock.calls).toEqual([[Pressable]])
    act(() => platform.pressable('moving').pressIn())
    expect(platform.pressable('moving').props.style).toEqual([{ opacity: 1 }])
  })

  it('keeps the animated form once given a layout, and follows the press of a Pressable where it is given none', () => {
    const { styled } = createStyle(theme, { animated })
    const Button = styled(Pressable)({ opacity: 1, ...at(state('pressed'), { opacity: 0.7 }) })
    function Screen({ isOpen }: { isOpen?: boolean }) {
      const layout = useLayoutTransition({ duration: 200 })
      return <Button testID="drawer" {...(isOpen ? layout : undefined)} />
    }
    const view = render(<Screen />)
    view.rerender(<Screen isOpen />)
    view.rerender(<Screen />)
    // An animated component reads a list, so the press is kept by the binding.
    const record = platform.pressable('drawer')
    expect(record.style).toEqual([{ opacity: 1 }])
    act(() => record.pressIn())
    expect(record.style).toEqual([{ opacity: 0.7 }])
    act(() => record.pressOut())
    expect(record.style).toEqual([{ opacity: 1 }])
  })

  it('calls a function style of a Pressable that was given a layout with the press the binding keeps', () => {
    const { styled } = createStyle(theme, { animated })
    const Button = styled(Pressable)({ ...at(state('disabled'), { opacity: 0.5 }) })
    const own = (({ pressed }: { pressed: boolean }) => ({ flex: pressed ? 2 : 1 })) as never
    function Screen({ isOpen }: { isOpen?: boolean }) {
      const layout = useLayoutTransition({ duration: 200 })
      return <Button testID="panel" style={own} {...(isOpen ? layout : undefined)} />
    }
    const view = render(<Screen isOpen />)
    view.rerender(<Screen />)
    const record = platform.pressable('panel')
    act(() => record.pressIn())
    expect(record.style).toEqual([{}, { flex: 2 }])
    act(() => record.pressOut())
    expect(record.style).toEqual([{}, { flex: 1 }])
  })
})
