// The type tests of `@umber-style/motion/react-hybrid`: one component for the web and for React Native uses
// every hook. `pnpm typecheck` compiles this file with and without the `react-native` export condition
// (tsconfig.native.json), and both must pass.
import { expectTypeOf } from 'vitest'
import {
  useAnimate,
  useInView,
  useLayoutTransition,
  useMotionValue,
  useScrollProgress,
  useSpringValue,
  useTimelineProgress,
  useToggle,
  useTransformValue,
  type HybridLayoutTransition,
  type HybridLayoutTransitionProps,
  type HybridReadonlyValue,
  type HybridValue,
} from '@umber-style/motion/react-hybrid'
import type { SharedStyleValue } from '@umber-style/core'

const Host = (props: { id?: string }) => <i id={props.id} />

/** The one source: every hook, written once. Never rendered: the runtime tests render each platform's own. */
function Source() {
  const [isOn, toggle, toggleProps] = useToggle()
  const left = useMotionValue('10%')
  const opacity = useMotionValue(0.5)
  const spring = useSpringValue(opacity, { stiffness: 200, damping: 20, mass: 1 })
  const doubled = useTransformValue(() => {
    'worklet'
    return spring.get() * 2
  })
  const animate = useAnimate()
  const scroll = useScrollProgress({ axis: 'y' })
  const { isInView, props } = useInView({ scroll, amount: 0.5, margin: -20, repeat: true })
  const { progress, props: measured } = useTimelineProgress('view()', scroll, {
    start: 'entry 0%',
    end: 'cover 50%',
  })
  const style: Record<string, SharedStyleValue> = { left, opacity: doubled, width: progress }
  const layout = useLayoutTransition({
    duration: 200,
    easing: 'ease-in',
    delay: 10,
    isOptional: true,
  })
  const controls = animate(opacity, 1, { duration: 200, delay: 10, easing: 'ease-out' })
  controls.stop()
  void controls.finished
  void [isOn, toggle, isInView, scroll.offset.get(), scroll.progress.get()]
  return (
    <div ref={scroll.ref} onScroll={scroll.onScroll}>
      <div id="moving" {...layout} />
      <Host id="a" {...toggleProps} {...props} {...measured} />
      <i {...props} style={undefined} />
      <b id={String(Object.keys(style))} />
    </div>
  )
}

describe('the types of motion/react-hybrid', () => {
  it('has values with get() and set(), and values that are only read', () => {
    function check() {
      expectTypeOf(useMotionValue(1)).toEqualTypeOf<HybridValue<number>>()
      expectTypeOf(useMotionValue('5%')).toEqualTypeOf<HybridValue<`${number}%`>>()
    }
    expectTypeOf(check).toBeFunction()
    expectTypeOf(useSpringValue).returns.toEqualTypeOf<HybridReadonlyValue<number>>()
    expectTypeOf(useTransformValue).returns.toEqualTypeOf<HybridReadonlyValue<number>>()
    expectTypeOf<HybridValue<number>['get']>().toEqualTypeOf<() => number>()
    expectTypeOf<HybridReadonlyValue>().not.toHaveProperty('set')
    expectTypeOf<HybridValue<number>>().toExtend<SharedStyleValue>()
    expectTypeOf<HybridReadonlyValue<number>>().toExtend<SharedStyleValue>()
    expectTypeOf(Source).toBeFunction()
  })

  it('names the layout transition, which shared code cannot read or make', () => {
    type Layout = HybridLayoutTransitionProps['layout']
    expectTypeOf<Layout>().not.toBeAny()
    expectTypeOf<Layout>().toEqualTypeOf<HybridLayoutTransition | undefined>()
    expectTypeOf<object>().not.toExtend<HybridLayoutTransition>()
    type Named = HybridLayoutTransitionProps<'layoutTransition'>
    expectTypeOf<Named['layoutTransition']>().toEqualTypeOf<HybridLayoutTransition | undefined>()
    expectTypeOf<Named>().not.toHaveProperty('layout')
  })

  it('has no .value, takes no CSS margin, and takes a percentage and no other text', () => {
    function misuse() {
      const value = useMotionValue(0)
      // @ts-expect-error a hybrid value has no .value
      void value.value
      // @ts-expect-error the margin is a number of pixels
      useInView({ margin: '10px 0px' })
      // @ts-expect-error the duration is required
      useLayoutTransition({ delay: 10 })
      // @ts-expect-error text that is not a percentage
      useMotionValue('10px')
      // @ts-expect-error all three options of the spring are required
      useSpringValue(value, { stiffness: 1 })
      // @ts-expect-error a transform returns a number
      useTransformValue(() => '1')
    }
    expectTypeOf(misuse).toBeFunction()
  })
})
