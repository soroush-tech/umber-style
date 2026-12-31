/** What one recording holds: the times between frames on the UI thread, and what was mounted. */
export interface Recording {
  /** Milliseconds from each frame to the next. */
  intervals: readonly number[]
  /** Items mounted while the frames were recorded. */
  mounts: number
}

/** The numbers of one recording. */
export interface Stats {
  frames: number
  /** Frames that came at least one refresh late. */
  overBudget: number
  /** Refreshes of the screen that had no new frame. */
  missed: number
  /** The longest time between two frames, in milliseconds. */
  longest: number
  /** The 95th percentile of the times between frames, in milliseconds. */
  p95: number
  mounts: number
}

export const METRICS = ['frames', 'overBudget', 'missed', 'longest', 'p95', 'mounts'] as const
export type Metric = (typeof METRICS)[number]

/**
 * A frame is late when it took more than this many budgets. A time between frames moves a little around
 * the budget, so "more than the budget" would count about half of the frames that were on time.
 */
export const LATE_FACTOR = 1.5

const COMMON_RATES = [60, 90, 120, 144]

/** The value at `share` (0 to 1) of the sorted list, by the nearest rank; 0 for an empty list. */
export function percentile(values: readonly number[], share: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)]
}

/**
 * The refresh rate of the screen from times between frames of a calm recording: the median, taken as a
 * common rate when it is within 8% of one. 60 where nothing was recorded.
 */
export function refreshRate(intervals: readonly number[]): number {
  const median = percentile(intervals, 0.5)
  if (median <= 0) return 60
  const rate = 1000 / median
  return COMMON_RATES.find((common) => Math.abs(rate - common) / common <= 0.08) ?? Math.round(rate)
}

export function summarize({ intervals, mounts }: Recording, refreshHz: number): Stats {
  const budget = 1000 / refreshHz
  const late = intervals.filter((interval) => interval > budget * LATE_FACTOR)
  return {
    frames: intervals.length,
    overBudget: late.length,
    missed: late.reduce((sum, interval) => sum + Math.round(interval / budget) - 1, 0),
    longest: intervals.reduce((max, interval) => Math.max(max, interval), 0),
    p95: percentile(intervals, 0.95),
    mounts,
  }
}

/** `+`: the engine's number is higher; `-`: lower; `=`: the difference is within the noise. */
export type Verdict = '+' | '-' | '='

export interface Comparison {
  alone: number
  engine: number
  /** The mean of engine minus alone, over the rounds. */
  difference: number
  /** Half of the 95% confidence interval of the difference; 0 with fewer than two rounds. */
  spread: number
  verdict: Verdict
}

// Student's t for a two-sided 95% interval, by degrees of freedom from 1.
const T_95 = [12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23]

export function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length
}

/**
 * A difference no larger than this is noise, however steady: the edge of the window moves the count of
 * frames by one, and the clock of the frames moves their times by less than a millisecond.
 */
export const FLOORS: Record<Metric, number> = {
  frames: 1,
  overBudget: 0,
  missed: 0,
  longest: 1,
  p95: 1,
  mounts: 0,
}

/**
 * Compares the two arms round by round: `alone[i]` and `engine[i]` were measured one after the other. With
 * one round there is no spread to tell noise by, so the verdict is `=`.
 */
export function compare(
  alone: readonly number[],
  engine: readonly number[],
  floor = 0
): Comparison {
  const differences = alone.map((value, round) => engine[round] - value)
  const difference = mean(differences)
  const count = differences.length
  let spread = 0
  if (count > 1) {
    const squares = differences.reduce((sum, value) => sum + (value - difference) ** 2, 0)
    const deviation = Math.sqrt(squares / (count - 1))
    spread = ((T_95[count - 2] ?? 2) * deviation) / Math.sqrt(count)
  }
  let verdict: Verdict = '='
  if (count > 1 && Math.abs(difference) > Math.max(spread, floor))
    verdict = difference > 0 ? '+' : '-'
  return { alone: mean(alone), engine: mean(engine), difference, spread, verdict }
}
