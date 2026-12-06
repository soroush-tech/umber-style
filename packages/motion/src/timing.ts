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

/** A timing with its defaults filled and its derived lengths worked out. */
interface ResolvedTiming {
  delay: number
  iterations: number
  iterationStart: number
  direction: PlayDirection
  fill: FillMode
  playbackRate: number
  duration: number
  activeDuration: number
  endTime: number
}

/** The timing with every default applied, and the active duration and end time that follow from it. */
function resolveTiming(timing: Timing): ResolvedTiming {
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
  return {
    delay,
    iterations,
    iterationStart,
    direction,
    fill,
    playbackRate,
    duration,
    activeDuration,
    endTime,
  }
}

/**
 * The phase of the effect at `localTime`, and the time snapped onto a boundary it is within a
 * microsecond of. A boundary belongs to the phase the clock is leaving: forwards, the end is already
 * after the interval; backwards (a negative playback rate), the start is already before it.
 */
function getPhase(resolved: ResolvedTiming, localTime: number): { phase: Phase; time: number } {
  const { delay, activeDuration, endTime, playbackRate } = resolved
  const isBackwards = playbackRate < 0
  const beforeBoundary = Math.max(Math.min(delay, endTime), 0)
  const snapped = snap(localTime, beforeBoundary)
  if (snapped < beforeBoundary || (isBackwards && snapped === beforeBoundary)) {
    return { phase: 'before', time: snapped }
  }
  const afterBoundary = Math.max(Math.min(delay + activeDuration, endTime), 0)
  const time = snap(snapped, afterBoundary)
  const isAfter = time > afterBoundary || (!isBackwards && time === afterBoundary)
  return { phase: isAfter ? 'after' : 'active', time }
}

/** Whether the fill keeps the effect applied in `phase`; the active phase always applies. */
function isFilled(phase: Phase, fill: FillMode): boolean {
  if (phase === 'before') {
    return fill === 'backwards' || fill === 'both'
  }
  if (phase === 'after') {
    return fill === 'forwards' || fill === 'both'
  }
  return true
}

/** The time into the active interval, held at its ends by the fill. */
function getActiveTime(resolved: ResolvedTiming, phase: Phase, time: number): number {
  const { delay, activeDuration } = resolved
  if (phase === 'before') {
    return Math.max(time - delay, 0)
  }
  if (phase === 'active') {
    return time - delay
  }
  return Math.max(Math.min(time - delay, activeDuration), 0)
}

/** How many iterations the effect is through, counting from zero and including `iterationStart`. */
function getOverallProgress(resolved: ResolvedTiming, phase: Phase, activeTime: number): number {
  const { duration, iterations, iterationStart } = resolved
  if (!isSameTime(duration, 0)) {
    return iterationStart + activeTime / duration
  }
  return iterationStart + (phase === 'before' ? 0 : iterations)
}

/** The fraction of the current iteration; reaching the end of the interval on a boundary is 1. */
function getSimpleProgress(
  resolved: ResolvedTiming,
  phase: Phase,
  activeTime: number,
  overall: number
): number {
  const simple = Number.isFinite(overall) ? overall % 1 : resolved.iterationStart % 1
  // Reaching the end of the active interval on an iteration boundary means the last iteration
  // finished, not that a new one began.
  const isFinished =
    Math.abs(simple) <= EPSILON &&
    phase !== 'before' &&
    isSameTime(activeTime, resolved.activeDuration) &&
    Math.abs(resolved.iterations) > EPSILON
  return isFinished ? 1 : simple
}

/** Which iteration the effect is in. */
function getIteration(
  resolved: ResolvedTiming,
  phase: Phase,
  simple: number,
  overall: number
): number {
  if (phase === 'after' && resolved.iterations === Infinity) {
    return Infinity
  }
  // Never below the first iteration, for an effect with no duration (crbug.com/954558).
  return simple === 1 ? Math.max(Math.floor(overall) - 1, 0) : Math.floor(overall)
}

/** Whether `iteration` runs from 0 to 1, as the direction and its parity say. */
function isForwardsIteration(direction: PlayDirection, iteration: number): boolean {
  const isEven = iteration === Infinity || Math.abs(iteration % 2) <= EPSILON
  return (
    direction === 'normal' ||
    (direction === 'alternate' && isEven) ||
    (direction === 'alternate-reverse' && !isEven)
  )
}

/** At the end, a progress a rounding error from it is the end, so a step easing reaches its last step. */
function snapEnd(progress: number, isForwards: boolean): number {
  if (isForwards && Math.abs(progress - 1) <= EPSILON) {
    return 1
  }
  if (!isForwards && Math.abs(progress) <= EPSILON) {
    return 0
  }
  return progress
}

/**
 * What an effect is doing at `localTime`, its own clock in milliseconds (the timeline's time less
 * the start time, scaled by the playback rate), or `undefined` where it does not apply because its
 * fill does not reach there. The Web Animations timing model as Chrome computes it.
 */
export function progressAt(timing: Timing, localTime: number): IterationProgress | undefined {
  const resolved = resolveTiming(timing)
  const { phase, time } = getPhase(resolved, localTime)
  if (!isFilled(phase, resolved.fill)) {
    return undefined
  }
  const activeTime = getActiveTime(resolved, phase, time)
  const overall = getOverallProgress(resolved, phase, activeTime)
  const simple = getSimpleProgress(resolved, phase, activeTime, overall)
  const iteration = getIteration(resolved, phase, simple, overall)
  const isForwards = isForwardsIteration(resolved.direction, iteration)
  const directed = isForwards ? simple : 1 - simple
  return {
    iteration,
    progress: phase === 'after' ? snapEnd(directed, isForwards) : directed,
    isBefore: isForwards ? phase === 'before' : phase === 'after',
  }
}
