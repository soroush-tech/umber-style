import { act, render } from '@testing-library/react'
import { expectTypeOf } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { createCache } from '@umber-style/core'
import { CacheProvider } from '@umber-style/react'
import * as motion from '@umber-style/motion/react-hybrid'
import * as motionNative from '../../motion/src/react-hybrid-native'
import { createStyle as createWebStyle } from './react'
import { createStyle as createNativeStyle } from './react-native'
import { animated } from './react-native-animated'
import type { SharedStyleObject } from 'umber-style/react-hybrid'

// One source for web and mobile, with the hooks of `@umber-style/motion/react-hybrid` and the `styled` of
// `umber-style/react-hybrid`. `pnpm typecheck` compiles this file with and without the `react-native` export
// condition (the types of both are the shared ones); at run time it is rendered once on the web binding and
// once on the React Native binding, each with the entry of its own platform.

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
