import { animateSequence } from './animateSequence'
import { animateTarget } from './animateTarget'
import type {
  AnimateControls,
  AnimateElementKeyframes,
  AnimateOptions,
  AnimateValueOptions,
  AnimateValueTarget,
  SequenceOptions,
  SequenceSegment,
} from './animateOptions'
import type { StyleValue } from './styleValue'

/**
 * Animates a value or an element, or runs a sequence, and returns the controls.
 *
 * A value (`styleValue` or a derived value) is animated on the frame loop with motion's easing and
 * timing: `to` is one target (from where the value is) or keyframes, the first of which is the start,
 * with `offsets` for where they sit. A number, a percentage and text (mixed as `mix` does) all work. It
 * starts through the value's control, so `isAnimating()`, `animationStart`, `animationComplete` and `jump`
 * work, and another `animate` of the value stops this one.
 *
 * An element runs the browser's `element.animate(keyframes, timing)`, with the duration and delays in
 * milliseconds and an easing as its CSS text. It never calls `commitStyles()` and writes no `style`
 * attribute: the end state belongs to the element's class, unless `fill` says otherwise. An element
 * that has no `animate` (a server) does nothing and gets controls that are done, as does a value where
 * there are no frames.
 *
 * A sequence is an array of segments `[target, keyframes, { at, duration, ... }]` and labels (strings):
 * see animate.docs.md for where `at` puts a segment.
 *
 * Throws a `RangeError` for a duration, delay or iteration count that is not valid, and a `TypeError`
 * for keyframes the value cannot take, an easing that is not one and an unknown label.
 */
export function animate(
  sequence: readonly (SequenceSegment | string)[],
  options?: SequenceOptions
): AnimateControls
export function animate<V extends number | string>(
  value: StyleValue<V>,
  to: AnimateValueTarget<V>,
  options: AnimateValueOptions
): AnimateControls
export function animate(
  element: Element,
  keyframes: AnimateElementKeyframes,
  options: AnimateOptions
): AnimateControls
export function animate(target: unknown, second?: unknown, third?: unknown): AnimateControls {
  if (Array.isArray(target)) return animateSequence(target, second as SequenceOptions | undefined)
  return animateTarget(target, second, third as AnimateValueOptions)
}
