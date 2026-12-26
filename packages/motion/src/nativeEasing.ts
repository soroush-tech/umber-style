import type { Easing } from './easing'
import { fromCss } from './easingCss'
import { evaluate } from './evaluate'

/** How many equal steps of time the table of an easing has: 256 steps are 257 samples. */
export const TABLE_STEPS = 256

/** The progress of an easing at each of `TABLE_STEPS + 1` equal steps of time, from 0 to 1. */
export type EasingTable = readonly number[]

/**
 * The table of `easing`: `evaluate` at each step, on the JavaScript thread, so that the curve is the one
 * the web runs. The table is a plain array of numbers, which a worklet can hold.
 */
export function sampleEasing(easing: Easing | string): EasingTable {
  return Array.from({ length: TABLE_STEPS + 1 }, (_, index) =>
    evaluate(easing, index / TABLE_STEPS)
  )
}

/**
 * The progress at `t` read from `table` by a straight line between its two nearest samples. `t` is
 * clamped to 0..1, as `evaluate` clamps it; the answer is not, so a spring that overshoots still does.
 * A worklet: it runs on the UI thread, over a table that was sampled on the JavaScript thread.
 */
export function readEasingTable(table: EasingTable, t: number): number {
  'worklet'
  const steps = table.length - 1
  const position = Math.min(Math.max(t, 0), 1) * steps
  const index = Math.min(Math.floor(position), steps - 1)
  const from = table[index]
  return from + (table[index + 1] - from) * (position - index)
}

/**
 * The easing function of `easing` for a timing animation of the UI thread: `(t) => progress`, a worklet
 * over the table of the easing.
 */
export function createEasingWorklet(easing: Easing | string): (t: number) => number {
  const table = sampleEasing(easing)
  return (t: number) => {
    'worklet'
    return readEasingTable(table, t)
  }
}

/**
 * The easing function of a layout transition. For a cubic bezier it also has `bezier`, the four numbers of
 * the curve with x clamped to 0..1 as `toCss` writes them, and `factory`: what the web path of the animation
 * library reads to write `cubic-bezier()`. A UI thread calls the function itself and reads neither. Every
 * other easing is the function of `createEasingWorklet` alone.
 */
export function createLayoutEasing(easing: Easing | string): (t: number) => number {
  const run = createEasingWorklet(easing)
  // Text that is not an easing has thrown by now.
  const curve = typeof easing === 'string' ? (fromCss(easing) as Easing) : easing
  if (curve.kind !== 'bezier') return run
  const { x1, y1, x2, y2 } = curve
  const bezier = [Math.min(Math.max(x1, 0), 1), y1, Math.min(Math.max(x2, 0), 1), y2]
  return Object.assign(run, { bezier, factory: () => run })
}
