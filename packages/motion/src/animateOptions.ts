import type { LivePercent } from '@umber-style/core'
import type { Easing } from './easing'
import type { StyleValue, StyleValueInput } from './styleValue'
import type { FillMode, PlayDirection } from './timing'

/** How an animation runs. Times are milliseconds. */
export interface AnimateOptions {
  /** One iteration, in milliseconds. 0 or more. */
  duration: number
  /** Milliseconds before the first iteration; negative starts part-way in. Default 0. */
  delay?: number
  /** Milliseconds after the last iteration. Default 0. */
  endDelay?: number
  /** The easing of each iteration: a description or CSS text. Default `linear`. */
  easing?: Easing | string
  /** How many iterations; `Infinity` never ends. 0 or more. Default 1. */
  iterations?: number
  /** Which way each iteration runs. Default `normal`. */
  direction?: PlayDirection
  /**
   * Whether the animation applies outside its interval. On an element it is the browser's own `fill` (the
   * default leaves the end state to the class). A value always keeps its end; `backwards` and `both` also
   * set its first keyframe during the delay.
   */
  fill?: FillMode
}

/** The options of the animation of a value: the timing, and where the keyframes sit. */
export interface AnimateValueOptions extends AnimateOptions {
  /** The place of each keyframe in an iteration, 0..1 and not decreasing, one for each keyframe. Default: evenly spaced. */
  offsets?: readonly number[]
}

/** What a value animates to: one target, or keyframes (the first is where it starts). */
export type AnimateValueTarget<V extends number | string> =
  | StyleValueInput<V>
  | readonly StyleValueInput<V>[]

/** What an element animates through: the keyframes of `element.animate`. */
export type AnimateElementKeyframes = Keyframe[] | PropertyIndexedKeyframes

/** Where a segment of a sequence starts: milliseconds, `'+200'` or `'-100'` from the end of the one before, `'<'` with its start, or a label. */
export type SequenceAt = number | string

/** The options of one segment of a sequence: those of an animation, and where it starts. */
export interface SequenceSegmentOptions extends AnimateValueOptions {
  /** Where it starts. Default: at the end of the segment before. */
  at?: SequenceAt
}

/** A value that a segment can animate, whatever it holds. */
export type AnimatableValue = StyleValue<number> | StyleValue<LivePercent> | StyleValue<string>

/** One segment of a sequence: what it animates, what to, and how. */
export type SequenceSegment = readonly [
  target: AnimatableValue | Element,
  to: AnimateValueTarget<number | string> | AnimateElementKeyframes,
  options: SequenceSegmentOptions,
]

/** The options of a whole sequence. */
export interface SequenceOptions {
  /** Milliseconds added to the start of every segment. Default 0. */
  delay?: number
}

/** What runs an animation, the same for a value, an element and a sequence. */
export interface AnimateControls {
  /** Plays it, or plays it again from the start when it ended. */
  play(): void
  /** Holds it where it is. */
  pause(): void
  /** Cancels it with no completion: a value stays where it is, an element goes back to its class. */
  stop(): void
  /** Jumps to the end, as a completion. A `RangeError` for an animation that never ends. */
  complete(): void
  /** Where it is, in milliseconds on its own clock, delay included. */
  time: number
  /** How fast its clock runs: 1 is real time, negative runs backwards. */
  speed: number
  /** Resolves the first time it completes or is stopped; it never rejects. */
  readonly finished: Promise<void>
}

/** Controls that are done: for an animation that has nothing to run on (a server). */
export function createFinishedControls(): AnimateControls {
  return {
    play() {},
    pause() {},
    stop() {},
    complete() {},
    time: 0,
    speed: 1,
    finished: Promise.resolve(),
  }
}

/** The `RangeError` for completing an animation that never ends. */
export function createEndlessError(): RangeError {
  return new RangeError(
    'animate(): an animation that never ends has no end to complete: use stop().'
  )
}

/** Throws a `TypeError` or `RangeError` for options that are not a duration and the rest as described. */
export function checkAnimateOptions(options: AnimateOptions): void {
  if (typeof options !== 'object' || options === null) {
    throw new TypeError('animate(): options with a duration are required.')
  }
  const { duration, delay = 0, endDelay = 0, iterations = 1 } = options
  if (!Number.isFinite(duration) || duration < 0) {
    throw new RangeError('animate(): duration must be a number of milliseconds, 0 or more.')
  }
  if (!Number.isFinite(delay) || !Number.isFinite(endDelay)) {
    throw new RangeError('animate(): delay and endDelay must be numbers of milliseconds.')
  }
  if (Number.isNaN(iterations) || iterations < 0) {
    throw new RangeError('animate(): iterations must be 0 or more.')
  }
}

/** The time on its own clock at which the animation ends: delay, active time and end delay; `Infinity` for iterations that never end. */
export function getEndTime(options: AnimateOptions): number {
  const { duration, delay = 0, endDelay = 0, iterations = 1 } = options
  const active = duration === 0 || iterations === 0 ? 0 : duration * iterations
  return Math.max(delay + active + endDelay, 0)
}
