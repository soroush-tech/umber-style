import { useState } from 'react'
import { isDevelopment } from '@umber-style/core'
import { readSharedState } from '@umber-style/core/internal'
// Types only: this module loads nothing of the animation library, which an app may not have.
import type { LinearTransition } from 'react-native-reanimated'
import type { Easing } from './easing'
import { createEasingWorklet } from './nativeEasing'

/**
 * The mark on the value of `layout`: the React Native binding renders the animated form of a component
 * that is given it. The two packages share the key and no import.
 */
const LAYOUT_TRANSITION = Symbol.for('umber-style.layout-transition')

/** How a change of layout is animated. */
export interface NativeLayoutTransitionOptions {
  /** One change, in milliseconds. 0 or more. */
  duration: number
  /** A description or CSS text: the curve is the one the web runs. Default `ease`, as `transition()` writes. */
  easing?: Easing | string
  /** Milliseconds before it starts. Default 0. */
  delay?: number
}

/** The props of an element whose change of layout is animated: spread them on it. */
export interface NativeLayoutTransitionProps {
  /** The layout transition of the animation library; none when no animation driver is configured. */
  readonly layout?: ReturnType<typeof LinearTransition.duration>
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

/** The props of one component, made of the options of its first render by the configured driver. */
function createLayoutTransition({
  duration,
  easing = 'ease',
  delay = 0,
}: NativeLayoutTransitionOptions): NativeLayoutTransitionProps {
  // The binding puts the driver here when `configure` or `createStyle` is given one.
  const { driver } = readSharedState(
    'motion.layout-transition@1',
    (): { driver?: LayoutDriver } => ({})
  )
  if (driver === undefined) {
    warnWithoutDriver()
    return NO_PROPS
  }
  const layout = driver.layoutTransition({
    duration,
    easing: createEasingWorklet(easing),
    delay,
  })
  return {
    layout: Object.assign(layout, {
      [LAYOUT_TRANSITION]: true,
    }) as unknown as NativeLayoutTransitionProps['layout'],
  }
}

/**
 * The props that make the platform animate a change of layout, for a size that a style changes at once:
 * spread them on each element whose frame changes, the one that gets the new size and the ones it moves.
 * The transition comes from the driver given to `configure({ animated })` or `createStyle`; without one
 * there are no props. The options are read at the first render only, and the same object is given in every
 * render.
 */
export function useLayoutTransition(
  options: NativeLayoutTransitionOptions
): NativeLayoutTransitionProps {
  const [props] = useState(() => createLayoutTransition(options))
  return props
}
