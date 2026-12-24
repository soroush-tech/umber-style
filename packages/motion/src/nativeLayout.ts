import { useMemo } from 'react'
import { isDevelopment } from '@umber-style/core'
import {
  readConfigurationOptions,
  readConfigurationUse,
  readSharedState,
} from '@umber-style/core/internal'
// Nothing here imports the animation library, in code or in types: an app may not have it.
import type { Easing } from './easing'
import { createEasingWorklet } from './nativeEasing'

/**
 * The mark on the value of `layout`: the React Native binding renders the animated form of a component
 * that is given it. The two packages share the key and no import.
 */
const LAYOUT_TRANSITION = Symbol.for('umber-style.layout-transition')

/** How a change of layout is animated. */
export interface NativeLayoutTransitionOptions<Name extends string = 'layout'> {
  /**
   * The name the hook returns its value under, for a component that has a `layout` prop of its own. Default
   * `layout`. The React Native binding gives the value to the element as `layout` either way.
   */
  prop?: Name
  /** One change, in milliseconds. 0 or more. */
  duration: number
  /** A description or CSS text: the curve is the one the web runs. Default `ease`, as `transition()` writes. */
  easing?: Easing | string
  /** Milliseconds before it starts. Default 0. */
  delay?: number
  /**
   * Whether the animation may be missing: no development warning where no driver runs it, as for a
   * library's component in an app that configured none. Default false.
   */
  isOptional?: boolean
}

declare const nativeLayoutTransition: unique symbol

/**
 * The layout transition of the animation library: opaque, so that the declarations load without the
 * library. It is spread on an element and never read.
 */
export interface NativeLayoutTransition {
  readonly [nativeLayoutTransition]: never
}

/**
 * The props of an element whose change of layout is animated: spread them on it. One prop, named `layout`
 * or as the option `prop` says: the layout transition of the animation library, or none when no animation
 * driver is configured.
 */
export type NativeLayoutTransitionProps<Name extends string = 'layout'> = {
  readonly [Key in Name]?: NativeLayoutTransition
}

/** What the hook takes from the animation driver that `configure({ animated })` was given. */
interface LayoutDriver {
  layoutTransition(timing: {
    duration: number
    easing: (t: number) => number
    delay: number
  }): object
}

/** No props: what the hook gives when no driver is configured. */
const NO_PROPS: NativeLayoutTransitionProps = Object.freeze({})

/** Whether the warning about a missing driver was made: once for the program. */
let hasWarned = false

/**
 * In development, warns once that there is no driver, so nothing animates. What `isDevelopment()` reads is
 * written out in front of it, so that a bundler that writes in production for `process.env.NODE_ENV` leaves
 * the text out of the bundle.
 */
function warnWithoutDriver(): void {
  if (
    hasWarned ||
    typeof process !== 'object' ||
    process.env == null ||
    process.env.NODE_ENV === 'production' ||
    !isDevelopment()
  ) {
    return
  }
  hasWarned = true
  console.warn(
    "[umber-style] useLayoutTransition() does not animate: no animation driver is configured, so a size changes at once. With react-native-reanimated installed, import { animated } from '@umber-style/react-native/animated' and pass it: configure({ animated }) or createStyle(theme, { animated })."
  )
}

/** The options as the hook passes them on, each default written in. */
type ReadOptions = [
  duration: number,
  easing: Easing | string,
  delay: number,
  isOptional: boolean,
  prop: string,
]

/**
 * Notes a name other than `layout` that a value is returned under: the React Native binding looks for the
 * mark under `layout` and these names only, never through every prop. The two packages share the key and no
 * import.
 */
function notePropName(prop: string): void {
  if (prop === 'layout') return
  readSharedState('motion.layout-transition-props@1', () => new Set<string>()).add(prop)
}

/** The props for one set of options, made by the configured driver. */
function createLayoutTransition(...options: ReadOptions): NativeLayoutTransitionProps<string> {
  const [duration, easing, delay, isOptional, prop] = options
  // The driver of `configure`, read from its options so that it follows them; else the one a styling of
  // `createStyle` noted. `resetForTests` forgets both.
  const driver = (readConfigurationOptions().animated ?? readConfigurationUse().layoutDriver) as
    | LayoutDriver
    | undefined
  if (driver === undefined) {
    if (!isOptional) warnWithoutDriver()
    return NO_PROPS
  }
  const layout = driver.layoutTransition({
    duration,
    easing: createEasingWorklet(easing),
    delay,
  })
  notePropName(prop)
  return {
    [prop]: Object.assign(layout, {
      // False where the animation is optional: the binding then says nothing when it cannot run it.
      [LAYOUT_TRANSITION]: !isOptional,
    }) as unknown as NativeLayoutTransition,
  }
}

/**
 * The props that make the platform animate a change of layout, for a size that a style changes at once:
 * spread them on each element whose frame changes, the one that gets the new size and the ones it moves.
 * The transition comes from the driver given to `configure({ animated })` or `createStyle`; without one
 * there are no props. The same object is given while the options are the same; changed options give a new
 * one.
 */
export function useLayoutTransition<Name extends string = 'layout'>({
  duration,
  easing = 'ease',
  delay = 0,
  isOptional = false,
  prop = 'layout' as Name,
}: NativeLayoutTransitionOptions<Name>): NativeLayoutTransitionProps<NoInfer<Name>> {
  // The options as text: an easing written as an object is a new object in every render.
  const key = JSON.stringify([duration, easing, delay, isOptional, prop])
  return useMemo(
    () => createLayoutTransition(...(JSON.parse(key) as ReadOptions)),
    [key]
  ) as NativeLayoutTransitionProps<Name>
}
