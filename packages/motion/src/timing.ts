/** Which way an iteration runs. */
export type PlayDirection = 'normal' | 'reverse' | 'alternate' | 'alternate-reverse'

/** Whether an effect applies outside its active interval. `auto` is `none` for a keyframe effect. */
export type FillMode = 'none' | 'forwards' | 'backwards' | 'both' | 'auto'

/** An effect's timing, as `getTiming()` reports it. Every field has the default the Web Animations model gives. */
export interface Timing {
  /** Milliseconds before the first iteration; negative starts part-way in. Default 0. */
  delay?: number
  /** Milliseconds after the last iteration: it extends the end time, not the active interval. Default 0. */
  endDelay?: number
  /** One iteration, in milliseconds; absent is `auto`, which for a keyframe effect is 0. */
  duration?: number
  /** How many iterations; `Infinity` for an endless effect. Default 1. */
  iterations?: number
  /** How far into the first iteration the effect starts. Default 0. */
  iterationStart?: number
  /** Which way each iteration runs. Default `normal`. */
  direction?: PlayDirection
  /** Whether it applies outside its interval. Default `none`. */
  fill?: FillMode
  /** How fast and which way the clock runs; only its sign is read here, for the phase boundaries. Default 1. */
  playbackRate?: number
}

/** What an effect is doing at a time. */
export interface IterationProgress {
  /** Which iteration, counting from the one `iterationStart` lands in. */
  iteration: number
  /** How far through that iteration, 0..1, with the direction already applied. */
  progress: number
  /**
   * Whether the progress is approached from below: the effect is before its interval running
   * forwards, or after it running backwards. A `steps()` easing reads it as its before flag.
   */
  isBefore: boolean
}

type Phase = 'before' | 'active' | 'after'

/** Chrome's tolerance on a time, in milliseconds: one microsecond. */
const TIME_TOLERANCE = 0.001

/** Chrome's tolerance on a progress: two bits of quantisation error. */
const EPSILON = 2 * Number.EPSILON

/** Whether two times are the same instant to Chrome. Infinities are only themselves. */
function isSameTime(a: number, b: number): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return a === b
  }
  return Math.abs(a - b) <= TIME_TOLERANCE
}

/** `time`, or `boundary` when the two are the same instant. */
function snap(time: number, boundary: number): number {
  return isSameTime(time, boundary) ? boundary : time
}

/**
 * What an effect is doing at `localTime`, its own clock in milliseconds (the timeline's time less
 * the start time, scaled by the playback rate), or `undefined` where it does not apply because its
 * fill does not reach there. The Web Animations timing model as Chrome computes it.
 */
export function progressAt(timing: Timing, localTime: number): IterationProgress | undefined {
  const {
    delay = 0,
    endDelay = 0,
    iterations = 1,
    iterationStart = 0,
    direction = 'normal',
    fill = 'none',
    playbackRate = 1,
  } = timing
  const duration = Math.max(timing.duration ?? 0, 0)
  const activeDuration = duration === 0 || iterations === 0 ? 0 : duration * iterations
  const endTime = Math.max(delay + activeDuration + endDelay, 0)

  // A boundary belongs to the phase the clock is leaving: forwards, the end is already after the
  // interval; backwards (a negative playback rate), the start is already before it.
  const isBackwards = playbackRate < 0
  const beforeBoundary = Math.max(Math.min(delay, endTime), 0)
  let time = snap(localTime, beforeBoundary)
  const afterBoundary = Math.max(Math.min(delay + activeDuration, endTime), 0)
  let phase: Phase = 'before'
  if (!(time < beforeBoundary || (isBackwards && time === beforeBoundary))) {
    time = snap(time, afterBoundary)
    phase = time > afterBoundary || (!isBackwards && time === afterBoundary) ? 'after' : 'active'
  }

  let activeTime: number
  if (phase === 'before') {
    if (fill !== 'backwards' && fill !== 'both') {
      return undefined
    }
    activeTime = Math.max(time - delay, 0)
  } else if (phase === 'active') {
    activeTime = time - delay
  } else {
    if (fill !== 'forwards' && fill !== 'both') {
      return undefined
    }
    activeTime = Math.max(Math.min(time - delay, activeDuration), 0)
  }

  const overall =
    iterationStart +
    (isSameTime(duration, 0) ? (phase === 'before' ? 0 : iterations) : activeTime / duration)
  let simple = Number.isFinite(overall) ? overall % 1 : iterationStart % 1
  // Reaching the end of the active interval on an iteration boundary means the last iteration
  // finished, not that a new one began.
  if (
    Math.abs(simple) <= EPSILON &&
    phase !== 'before' &&
    isSameTime(activeTime, activeDuration) &&
    Math.abs(iterations) > EPSILON
  ) {
    simple = 1
  }
  let iteration: number
  if (phase === 'after' && iterations === Infinity) {
    iteration = Infinity
  } else if (simple === 1) {
    // Never below the first iteration, for an effect with no duration (crbug.com/954558).
    iteration = Math.max(Math.floor(overall) - 1, 0)
  } else {
    iteration = Math.floor(overall)
  }

  const isEven = iteration === Infinity || Math.abs(iteration % 2) <= EPSILON
  const isForwards =
    direction === 'normal' ||
    (direction === 'alternate' && isEven) ||
    (direction === 'alternate-reverse' && !isEven)
  let progress = isForwards ? simple : 1 - simple
  // At the end, a progress a rounding error from it is the end, so a step easing reaches its last step.
  if (phase === 'after') {
    if (isForwards && Math.abs(progress - 1) <= EPSILON) {
      progress = 1
    } else if (!isForwards && Math.abs(progress) <= EPSILON) {
      progress = 0
    }
  }
  return { iteration, progress, isBefore: isForwards ? phase === 'before' : phase === 'after' }
}
