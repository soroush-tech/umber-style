import {
  useAnimate as useNativeAnimate,
  useMotionValue as useNativeMotionValue,
  useSpringValue as useNativeSpringValue,
  useTransformValue as useNativeTransformValue,
} from './nativeValues'
import {
  useInView as useNativeInView,
  useScrollProgress as useNativeScrollProgress,
  useTimelineProgress as useNativeTimelineProgress,
  type ScrollProgress,
} from './nativeScroll'
import { useLayoutTransition as useNativeLayoutTransition } from './nativeLayout'
import type {
  HybridAnimate,
  HybridInView,
  HybridInViewOptions,
  HybridLayoutTransitionOptions,
  HybridLayoutTransitionProps,
  HybridPercent,
  HybridReadonlyValue,
  HybridScroll,
  HybridScrollOptions,
  HybridSpringOptions,
  HybridTimelineProgress,
  HybridValue,
} from './react-hybrid.types'
import type { AnimationRange } from './timeline'
import type { SharedValue } from 'react-native-reanimated'

export { useToggle } from './react-native'
export type * from './react-hybrid.types'

/** A value of the component, made once: the shared value of the animation library, typed as the hybrid value. */
export function useMotionValue(initial: number): HybridValue<number>
export function useMotionValue(initial: HybridPercent): HybridValue<HybridPercent>
export function useMotionValue(
  initial: number | HybridPercent
): HybridValue<number | HybridPercent> {
  return useNativeMotionValue(initial as number) as unknown as HybridValue<number | HybridPercent>
}

/** A value that follows `source` with a spring: `useSpringValue` of `@umber-style/motion/react-native`. */
export function useSpringValue(
  source: HybridValue<number>,
  options: HybridSpringOptions
): HybridReadonlyValue<number> {
  return useNativeSpringValue(source as unknown as SharedValue<number>, options)
}

/** A value worked out of other values: `useTransformValue` of `@umber-style/motion/react-native`. `compute` is a worklet, which reads values with `get()`. */
export function useTransformValue(compute: () => number): HybridReadonlyValue<number> {
  return useNativeTransformValue(compute)
}

/** The `animate` of the component: that of `@umber-style/motion/react-native`. */
export function useAnimate(): HybridAnimate {
  return useNativeAnimate() as unknown as HybridAnimate
}

/** Whether the element that gets `props` is in view: `useInView` of `@umber-style/motion/react-native`. */
export function useInView(options?: HybridInViewOptions): HybridInView {
  return useNativeInView(options as Parameters<typeof useNativeInView>[0])
}

/** The scroll position of an animated scroll view: `useScrollProgress` of `@umber-style/motion/react-native`. */
export function useScrollProgress(options?: HybridScrollOptions): HybridScroll {
  return useNativeScrollProgress(options) as unknown as HybridScroll
}

/** The progress of an animation over a `scroll()` or `view()` timeline: `useTimelineProgress` of `@umber-style/motion/react-native`. */
export function useTimelineProgress(
  timeline: string,
  scroll: HybridScroll,
  range?: AnimationRange
): HybridTimelineProgress {
  return useNativeTimelineProgress(
    timeline,
    scroll as unknown as ScrollProgress,
    range
  ) as unknown as HybridTimelineProgress
}

/** The props that animate a change of layout: `useLayoutTransition` of `@umber-style/motion/react-native`. */
export function useLayoutTransition<Name extends string = 'layout'>(
  options: HybridLayoutTransitionOptions<Name>
): HybridLayoutTransitionProps<NoInfer<Name>> {
  return useNativeLayoutTransition(options) as unknown as HybridLayoutTransitionProps<Name>
}
