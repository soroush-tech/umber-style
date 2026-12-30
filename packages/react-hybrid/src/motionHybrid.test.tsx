import { act, render } from '@testing-library/react'
import { expectTypeOf } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { View } from 'react-native'
import { createAnimatedComponent } from 'react-native-reanimated'
import { createCache } from '@umber-style/core'
import { transition, transitions } from '@umber-style/motion'
import { CacheProvider } from '@umber-style/react'
import * as motion from '@umber-style/motion/react-hybrid'
import * as motionNative from '../../motion/src/react-hybrid-native'
import { createStyle as createWebStyle } from './index'
import { createStyle as createNativeStyle } from '@umber-style/react-native'
import { animated } from '@umber-style/react-native/animated'
import type { SharedStyleObject, styled as sharedStyled } from '@umber-style/react-hybrid'

// One source for web and mobile, with the hooks of `@umber-style/motion/react-hybrid` and the `styled` of
// `@umber-style/react-hybrid`. `pnpm typecheck` compiles this file with and without the `react-native` export
// condition (the types of both are the shared ones); at run time it is rendered once on the web binding and
// once on the React Native binding, each with the entry of its own platform. The region `shared-size` is
// the Sidebar and Collapse of docs/motion.md#a-size-that-pushes-content, copied into the page as it is.

// The library's official mock (see vitest.config.ts), with a spy on the function that wraps a component.
vi.mock('react-native-reanimated', async (importOriginal) => {
  const mock = await importOriginal<{ createAnimatedComponent: (component: never) => unknown }>()
  return { ...mock, createAnimatedComponent: vi.fn(mock.createAnimatedComponent) }
})

type Hooks = typeof motion

/** The source: written once against the shared types, given what each platform provides. */
function createSource(hooks: Hooks, Bar: typeof Placeholder, Pane: typeof Placeholder) {
  // region: hybrid
  const {
    useAnimate,
    useInView,
    useMotionValue,
    useScrollProgress,
    useSpringValue,
    useTransformValue,
  } = hooks

  function Meter() {
    const scroll = useScrollProgress()
    const { isInView, props } = useInView({ scroll, amount: 0.5, margin: 20 })
    const target = useMotionValue(0)
    const eased = useSpringValue(target, { stiffness: 220, damping: 26, mass: 1 })
    const opacity = useTransformValue(() => {
      'worklet'
      return Math.min(eased.get() + 0.25, 1)
    })
    const animate = useAnimate()
    return (
      <Pane ref={scroll.ref} onScroll={scroll.onScroll}>
        <Bar {...props} style={{ opacity }} />
        <Bar
          testID={isInView ? 'in' : 'out'}
          onPress={() => animate(target, 1, { duration: 300 })}
        />
      </Pane>
    )
  }
  // endregion: hybrid
  return Meter
}

/** What the styled components take, as far as this file reads it. */
declare const Placeholder: (props: Record<string, unknown>) => ReactNode

/** The Sidebar and the Collapse: written once, given what each platform provides. */
function createSizes(
  styled: typeof sharedStyled,
  Box: typeof Placeholder,
  Label: typeof Placeholder,
  useLayoutTransition: Hooks['useLayoutTransition']
) {
  // region: shared-size
  const DURATION = 200

  const Shell = styled(Box)(({ isCollapsed }: { isCollapsed: boolean }) => ({
    web: {
      display: 'grid',
      gridTemplateColumns: isCollapsed ? '64px 1fr' : '240px 1fr',
      ...transition({ property: 'grid-template-columns', duration: DURATION }),
    },
    native: { flexDirection: 'row' },
  }))
  const Rail = styled(Box)(({ isCollapsed }: { isCollapsed: boolean }) => ({
    overflow: 'hidden',
    native: { width: isCollapsed ? 64 : 240 },
  }))
  const RailContent = styled(Box)({ web: { whiteSpace: 'nowrap' }, native: { width: 240 } })
  const Main = styled(Box)({ native: { flex: 1 } })

  function Sidebar({ isCollapsed }: { isCollapsed: boolean }) {
    const layout = useLayoutTransition({ duration: DURATION })
    return (
      <Shell isCollapsed={isCollapsed}>
        <Rail isCollapsed={isCollapsed} {...layout}>
          <RailContent>
            <Label>Navigation</Label>
          </RailContent>
        </Rail>
        <Main {...layout}>
          <Label>Content</Label>
        </Main>
      </Shell>
    )
  }

  const Track = styled(Box)(({ isOpen }: { isOpen: boolean }) => ({
    web: {
      display: 'grid',
      gridTemplateRows: isOpen ? '1fr' : '0fr',
      visibility: isOpen ? 'visible' : 'hidden',
      ...transitions([
        transition({ property: 'grid-template-rows', duration: DURATION }),
        transition({ property: 'visibility', duration: DURATION }),
      ]),
    },
    native: { height: isOpen ? 'auto' : 0, overflow: 'hidden' },
  }))
  const Clip = styled(Box)({ web: { minHeight: 0, overflow: 'hidden' } })

  function Collapse({ isOpen }: { isOpen: boolean }) {
    const layout = useLayoutTransition({ duration: DURATION })
    return (
      <>
        <Track isOpen={isOpen} aria-hidden={!isOpen} {...layout}>
          <Clip>
            <Label>Content of any height</Label>
          </Clip>
        </Track>
        <Box {...layout}>
          <Label>What follows moves with it</Label>
        </Box>
      </>
    )
  }
  // endregion: shared-size
  return { Sidebar, Collapse }
}

/** A component with a `layout` prop of its own, animated: given what each platform provides. */
function createPanel(
  styled: typeof sharedStyled,
  Box: typeof Placeholder,
  useLayoutTransition: Hooks['useLayoutTransition']
) {
  // region: layout-prop
  const Flex = styled(Box)(({ layout }: { layout?: 'page' }) => ({
    native: { flex: layout === 'page' ? 1 : 0 },
  }))

  function Panel() {
    const transition = useLayoutTransition({ duration: 200, prop: 'layoutTransition' })
    return <Flex layout="page" {...transition} />
  }
  // endregion: layout-prop
  return Panel
}

const theme = { palette: { text: '#111111' } }

describe('one source with the hooks of motion/react-hybrid on the web', () => {
  it('renders the bar with its opacity read from a value, and says whether it is in view', () => {
    class FakeObserver {
      static last: FakeObserver | undefined
      constructor(readonly callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
        FakeObserver.last = this
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    const web = createWebStyle(theme, { prefix: 'mh', cache: createCache({ prefix: 'mh' }) })
    const Meter = createSource(
      motion,
      web.styled('div')({ height: 4 }) as typeof Placeholder,
      web.styled('section')({ overflow: 'auto' }) as typeof Placeholder
    )
    const { container } = render(
      <CacheProvider value={createCache({ prefix: 'mh' })}>
        <Meter />
      </CacheProvider>
    )
    const bar = container.querySelector('div') as HTMLElement
    expect(bar.getAttribute('data-umber-in-view')).toBeNull()
    act(() =>
      FakeObserver.last?.callback([{ target: bar, isIntersecting: true, intersectionRatio: 1 }])
    )
    expect(bar.getAttribute('data-umber-in-view')).toBe('')
    vi.unstubAllGlobals()
  })
})

describe('one source with the hooks of motion/react-hybrid on React Native', () => {
  it('renders the bar with the shared value in its style', () => {
    const native = createNativeStyle(theme, { animated })
    const calls: Record<string, unknown>[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props)
      return createElement('div', null, props.children as ReactNode)
    }
    const Meter = createSource(
      motionNative as Hooks,
      native.styled(View)({ height: 4 }) as typeof Placeholder,
      native.styled(View)({ overflow: 'scroll' }) as typeof Placeholder
    )
    render(<Meter />)
    const bar = calls.find(
      (call) => Array.isArray(call.style) && 'opacity' in (call.style[1] ?? {})
    )
    const [, entry] = (bar as { style: unknown }).style as [object, { opacity: { get(): number } }]
    expect(entry.opacity.get()).toBe(0.25)
  })
})

describe('one Sidebar and Collapse on the web', () => {
  it('changes the grid tracks of the parent, with a transition of them and no layout prop', () => {
    const web = createWebStyle(theme, { prefix: 'ms', cache: createCache({ prefix: 'ms' }) })
    const { Sidebar, Collapse } = createSizes(
      web.styled as unknown as typeof sharedStyled,
      'div' as unknown as typeof Placeholder,
      'span' as unknown as typeof Placeholder,
      motion.useLayoutTransition
    )
    const view = (isCollapsed: boolean, isOpen: boolean) => (
      <CacheProvider value={createCache({ prefix: 'ms' })}>
        <Sidebar isCollapsed={isCollapsed} />
        <Collapse isOpen={isOpen} />
      </CacheProvider>
    )
    const { container, rerender } = render(view(false, false))
    rerender(view(true, true))
    const rules = [...document.querySelectorAll('style')].map((tag) => tag.textContent).join('')
    for (const rule of [
      'grid-template-columns:240px 1fr',
      'grid-template-columns:64px 1fr',
      'transition:grid-template-columns 200ms ease',
      'grid-template-rows:0fr',
      'grid-template-rows:1fr',
      'transition:grid-template-rows 200ms ease, visibility 200ms ease',
    ]) {
      expect(rules).toContain(rule)
    }
    expect(rules).not.toContain('height:auto')
    expect(container.querySelector('[layout], [iscollapsed], [isopen]')).toBeNull()
    expect(container.querySelector('[aria-hidden="false"]')).not.toBeNull()
  })
})

describe('one Sidebar and Collapse on React Native', () => {
  it('sets the sizes at once and gives the layout transition to each element whose frame changes', () => {
    const native = createNativeStyle(theme, { animated })
    const calls: Record<string, unknown>[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props)
      return createElement('div', null, props.children as ReactNode)
    }
    const { Sidebar, Collapse } = createSizes(
      native.styled as unknown as typeof sharedStyled,
      native.styled(View)() as unknown as typeof Placeholder,
      native.styled(View)() as unknown as typeof Placeholder,
      motionNative.useLayoutTransition
    )
    const readMoving = () =>
      calls.filter((call) => call.layout !== undefined).map((call) => call.style)
    const view = (isCollapsed: boolean, isOpen: boolean) => (
      <>
        <Sidebar isCollapsed={isCollapsed} />
        <Collapse isOpen={isOpen} />
      </>
    )
    const { rerender } = render(view(false, false))
    expect(readMoving()).toEqual([
      [{ overflow: 'hidden', width: 240 }],
      [{ flex: 1 }],
      [{ height: 0, overflow: 'hidden' }],
      [],
    ])
    calls.length = 0
    rerender(view(true, true))
    expect(readMoving()).toEqual([
      [{ overflow: 'hidden', width: 64 }],
      [{ flex: 1 }],
      [{ height: 'auto', overflow: 'hidden' }],
      [],
    ])
  })
})

describe('the layout transition under another name, from one source on React Native', () => {
  it('animates a component that has a layout prop of its own, which its styles still read', () => {
    const native = createNativeStyle(theme, { animated })
    const Panel = createPanel(
      native.styled as unknown as typeof sharedStyled,
      native.styled(View)() as unknown as typeof Placeholder,
      motionNative.useLayoutTransition
    )
    vi.mocked(createAnimatedComponent).mockClear()
    const { container } = render(<Panel />)
    expect(vi.mocked(createAnimatedComponent).mock.calls).toEqual([[View]])
    expect(container.querySelector('view')!.getAttribute('data-style')).toBe('[{"flex":1}]')
  })
})

describe('the types of one source', () => {
  it('takes a hybrid value as a property value of a shared style', () => {
    function check() {
      const style: SharedStyleObject = {
        opacity: motion.useTransformValue(() => 1),
        left: motion.useMotionValue('10%'),
        width: motion.useSpringValue(motion.useMotionValue(0), {
          stiffness: 1,
          damping: 1,
          mass: 1,
        }),
      }
      return style
    }
    expectTypeOf(check).toBeFunction()
  })
})
