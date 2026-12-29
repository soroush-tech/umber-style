import { readLiveReference } from '@umber-style/core/internal'
import {
  animation,
  reducedAnimation,
  type AnimationOptions,
  type AnimationStyle,
} from './animation'
import { REDUCED_MOTION } from './reduce'
import type { StyleValue } from './styleValue'
import type { MotionTime } from './time'

/** The style of a scrubbed animation: the `animation-*` longhands of `animation()`, paused, with the delay that sets its position. */
export type ScrubStyle = AnimationStyle & { animationPlayState: 'paused' }

/** A time as CSS text: digits and `ms` or `s`. */
const CSS_TIME = /^(\d+(?:\.\d+)?|\.\d+)(ms|s)$/

/** The milliseconds of a time that is a number or CSS text such as `400ms` or `1.2s`; a `TypeError` for a token or `auto`. */
function readMilliseconds(time: MotionTime, name: string): number {
  if (typeof time === 'number') return time
  const match = CSS_TIME.exec(time.trim())
  if (match === null) {
    throw new TypeError(
      `scrub(): the ${name} must be a number of milliseconds or a time such as "400ms" or "1.2s", not "${time}".`
    )
  }
  return Number(match[1]) * (match[2] === 's' ? 1000 : 1)
}

/**
 * The style that runs an animation paused and puts it where `value` says: `animation-play-state: paused`
 * and `animation-delay: calc(<value> * -<duration>)`, so that a value of 0 is the first keyframe and 1 is
 * the last, and the browser reads the position from the CSS variable of the value: JavaScript changes the
 * one variable (`value.set`), and plain CSS moves the animation, with its easing, and no `style`
 * attribute is written. `effect` is what `animation()` returned or the options it takes. A value outside
 * 0..1 is held at an end.
 *
 * The animation runs once on the document timeline: its duration must be a number of milliseconds or a
 * time in `ms` or `s` (not a token), its delay 0 (the value is the position), its iterations 1, and its
 * timeline `auto`; a `RangeError` or a `TypeError` says which. The fill is `both`, so that the end is
 * held at 1. Where the effect has a `reduce` block, the style has the block of an animation that
 * holds its end, whatever fill the effect has, so a visitor who asked for less motion sees the end
 * state. Also a `TypeError` for a value that holds a percentage or text.
 */
export function scrub(value: StyleValue, effect: AnimationStyle | AnimationOptions): ScrubStyle {
  if (typeof value.get() !== 'number') {
    throw new TypeError('scrub(): the value must hold a number from 0 to 1.')
  }
  const style = 'animationName' in effect ? effect : animation(effect)
  const { [REDUCED_MOTION]: reduced, ...longhands } = style
  const duration = readMilliseconds(longhands.animationDuration, 'duration')
  if (Number.isNaN(duration) || duration <= 0)
    throw new RangeError('scrub(): the duration must be more than 0.')
  if (readMilliseconds(longhands.animationDelay, 'delay') !== 0) {
    throw new RangeError('scrub(): the delay must be 0: the value sets where the animation is.')
  }
  if (String(longhands.animationIterationCount) !== '1') {
    throw new RangeError('scrub(): the animation must run once: iterations must be 1.')
  }
  if (longhands.animationTimeline !== 'auto') {
    throw new TypeError(
      'scrub(): the animation must run on the document timeline, not a scroll or view timeline.'
    )
  }
  return {
    ...longhands,
    animationDelay: `calc(${readLiveReference(value)} * -${duration}ms)`,
    animationFillMode: 'both',
    animationPlayState: 'paused',
    ...(reduced !== undefined && {
      // The block of the fill written here, not of the effect's: a fill of `none` would remove it.
      [REDUCED_MOTION]: reducedAnimation('both', 1, longhands.animationDirection),
    }),
  }
}
