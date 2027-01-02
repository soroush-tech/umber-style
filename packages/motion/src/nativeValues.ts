import { useEffect, useState } from 'react'
import {
  cancelAnimation,
  useDerivedValue,
  useAnimatedReaction,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type DerivedValue,
  type SharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import type { Easing } from './easing'
import { createEasingWorklet } from './nativeEasing'

/** The physics of a spring value, as `useSpringValue` of the web takes them: the animation library decides when it is at rest, so there is no `restDelta` or `restSpeed`. */
export interface NativeSpringOptions {
  /** How hard the spring pulls towards the target, per unit of distance. Above 0. */
  stiffness: number
  /** How much it resists moving, per unit of speed. 0 or more: 0 never comes to rest. */
  damping: number
  /** What the spring carries. Above 0. */
  mass: number
}

/** How a value is animated: the timing options of `animate` that a value takes. */
export interface NativeAnimateOptions {
  /** One run, in milliseconds. 0 or more. */
  duration: number
  /** Milliseconds before it starts. Default 0. */
  delay?: number
  /** A description or CSS text: the curve is the one the web runs. Default `linear`. */
  easing?: Easing | string
}

/** What runs an animation of a value. */
export interface NativeAnimateControls {
  /** Cancels it: the value stays where it is, and `finished` resolves. */
  stop(): void
  /** Resolves when it ends or is stopped, or when something else sets the value; it never rejects. */
  readonly finished: Promise<void>
}

/** The `animate` of a component: it runs a shared value to a target. */
export type NativeAnimate = (
  value: SharedValue<number>,
  to: number,
  options: NativeAnimateOptions
) => NativeAnimateControls

/**
 * A value of the component, a shared value made once: a number, or a percentage as text (the first
 * argument is read at the first render only). Put it in a style as it is: the binding gives the view the
 * animated form of its component, and changing the value renders nothing.
 */
export function useMotionValue(initial: number): SharedValue<number>
export function useMotionValue(initial: `${number}%`): SharedValue<`${number}%`>
export function useMotionValue(
  initial: number | `${number}%`
): SharedValue<number> | SharedValue<`${number}%`> {
  return useSharedValue(initial) as SharedValue<number>
}

/**
 * A value that follows `source` with a spring. The physics are those of `springValue`, the damped
 * oscillator of `stiffness`, `damping` and `mass`, run on the UI thread by the animation library's own
 * spring, which solves the same equation and keeps the speed when the target changes. The options are
 * read at the first render only. Throws a `RangeError` for a stiffness or mass that is not above 0 and
 * a damping below 0.
 */
export function useSpringValue(
  source: SharedValue<number>,
  options: NativeSpringOptions
): SharedValue<number> {
  const { stiffness, damping, mass } = options
  if (
    Number.isNaN(stiffness) ||
    stiffness <= 0 ||
    Number.isNaN(mass) ||
    mass <= 0 ||
    Number.isNaN(damping) ||
    damping < 0
  ) {
    throw new RangeError(
      'useSpringValue(): stiffness and mass must be above 0 and damping 0 or more.'
    )
  }
  // The first render alone: a shared value that is read in a later one is a warning of the library.
  const [initial] = useState(() => source.get())
  const value = useSharedValue(initial)
  useAnimatedReaction(
    () => source.value,
    (target) => {
      value.value = withSpring(target, { stiffness, damping, mass })
    }
  )
  return value
}

/**
 * A value worked out of other values, made once: `compute` runs on the UI thread, so it must be a
 * worklet (`'worklet'` as its first statement) that reads shared values with `.value`, and it runs again
 * when one of them changes.
 */
export function useTransformValue(compute: () => number): DerivedValue<number> {
  return useDerivedValue(compute)
}

/** The `animate` of one component, and what stops what it started. */
function createNativeAnimate(): { animate: NativeAnimate; stopAll(): void } {
  const running = new Set<NativeAnimateControls>()
  const animate: NativeAnimate = (value, to, { duration, delay = 0, easing = 'linear' }) => {
    // Called by the UI thread when the animation ends, is cancelled, or loses the value to another write.
    let done: () => void
    const finished = new Promise<void>((resolve) => {
      done = () => {
        running.delete(controls)
        resolve()
      }
    })
    const controls: NativeAnimateControls = { stop: () => cancelAnimation(value), finished }
    running.add(controls)
    const timing = withTiming(to, { duration, easing: createEasingWorklet(easing) }, () => {
      'worklet'
      scheduleOnRN(done)
    })
    value.value = delay > 0 ? withDelay(delay, timing) : timing
    return controls
  }
  return {
    animate,
    stopAll() {
      for (const controls of running) controls.stop()
    },
  }
}

/**
 * The `animate` of the component: it runs a shared value to a target over `duration` along the curve of
 * `easing`, which is the web's curve (`evaluate` sampled once on the JavaScript thread, followed on the
 * UI thread). Each animation it starts is stopped when the component unmounts. The function is the same
 * for the life of the component.
 */
export function useAnimate(): NativeAnimate {
  const [scoped] = useState(createNativeAnimate)
  useEffect(() => scoped.stopAll, [scoped])
  return scoped.animate
}
