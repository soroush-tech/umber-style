import { useState } from 'react'
import { LinearTransition } from 'react-native-reanimated'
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
  /** The layout transition of the animation library. */
  readonly layout: ReturnType<typeof LinearTransition.duration>
}

/** The props of one component, made of the options of its first render. */
function createLayoutTransition({
  duration,
  easing = 'ease',
  delay = 0,
}: NativeLayoutTransitionOptions): NativeLayoutTransitionProps {
  const timed = LinearTransition.duration(duration).easing(createEasingWorklet(easing))
  const layout = delay > 0 ? timed.delay(delay) : timed
  return { layout: Object.assign(layout, { [LAYOUT_TRANSITION]: true }) }
}

/**
 * The props that make the platform animate a change of layout, for a size that a style changes at once:
 * spread them on each element whose frame changes, the one that gets the new size and the ones it moves.
 * The options are read at the first render only, and the same object is given in every render.
 */
export function useLayoutTransition(
  options: NativeLayoutTransitionOptions
): NativeLayoutTransitionProps {
  const [props] = useState(() => createLayoutTransition(options))
  return props
}
