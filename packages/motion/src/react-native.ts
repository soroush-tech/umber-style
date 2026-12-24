import { useCallback, useState } from 'react'
import type { LinearTransition } from 'react-native-reanimated'
import { TOGGLE_OFF_PROPS, TOGGLE_ON_PROPS, type ToggleProps } from './hosted'
import {
  useLayoutTransition as useOpaqueLayoutTransition,
  type NativeLayoutTransitionOptions,
} from './nativeLayout'

// The core's types that the declarations of this entry name, so a library that depends on this package
// alone can name them too (#108).
export type { Cache, LivePercent, LiveValue } from '@umber-style/core'
export type { ToggleProps } from './hosted'
export {
  useAnimate,
  useMotionValue,
  useSpringValue,
  useTransformValue,
  type NativeAnimate,
  type NativeAnimateControls,
  type NativeAnimateOptions,
  type NativeSpringOptions,
} from './nativeValues'
export {
  useInView,
  useScrollProgress,
  useTimelineProgress,
  type InViewProps,
  type MeasuredProps,
  type NativeInView,
  type NativeInViewOptions,
  type NativeRef,
  type ScrollProgress,
  type ScrollProgressOptions,
  type TimelineProgress,
} from './nativeScroll'
export type { NativeAmount } from './nativeTimeline'
export type { NativeLayoutTransitionOptions } from './nativeLayout'

/**
 * The props of an element whose change of layout is animated: spread them on it. One prop, named `layout`
 * or as the option `prop` says: the layout transition of the animation library, or none when no animation
 * driver is configured.
 */
export type NativeLayoutTransitionProps<Name extends string = 'layout'> = {
  readonly [Key in Name]?: ReturnType<typeof LinearTransition.duration>
}

/**
 * The hook of `./layout`, with the library's type on `layout`: this entry imports the library already, and
 * `./layout`, which an app without it may import, types the value as opaque. So the library's animated
 * components take it here.
 */
export const useLayoutTransition = useOpaqueLayoutTransition as unknown as <
  Name extends string = 'layout',
>(
  options: NativeLayoutTransitionOptions<Name>
) => NativeLayoutTransitionProps<NoInfer<Name>>

/**
 * Whether it is on, a function that flips it, and the props that put it on an element: `data-on` while it
 * is on, so the block of `on('toggle')` applies (the binding takes the prop as a state), and none while it
 * is off.
 */
export function useToggle(isOnAtFirst = false): [boolean, () => void, ToggleProps] {
  const [isOn, setIsOn] = useState(isOnAtFirst)
  const toggle = useCallback(() => setIsOn((previous) => !previous), [])
  return [isOn, toggle, isOn ? TOGGLE_ON_PROPS : TOGGLE_OFF_PROPS]
}
