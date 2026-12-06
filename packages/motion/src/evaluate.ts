import type { Easing, LinearPoint, StepPosition } from './easing'
import { fromCss } from './easingCss'
import { createPhysicsCurve } from './physics'

/** How many halvings the bezier input search takes: sixty brings the bracket below what a double holds. */
const HALVINGS = 60

const clampUnit = (value: number): number => Math.min(Math.max(value, 0), 1)

/**
 * The progress of the cubic bezier through `(x1, y1)` and `(x2, y2)` at input `t`. The input is found
 * by bisection: `x` is monotonic once its controls are clamped, so halving always brackets.
 */
function getBezierProgress(x1: number, y1: number, x2: number, y2: number, t: number): number {
  const cx = 3 * clampUnit(x1)
  const bx = 3 * (clampUnit(x2) - clampUnit(x1)) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const target = clampUnit(t)
  if (target === 0 || target === 1) {
    return target
  }
  let low = 0
  let high = 1
  for (let step = 0; step < HALVINGS; step += 1) {
    const middle = (low + high) / 2
    if (((ax * middle + bx) * middle + cx) * middle < target) {
      low = middle
    } else {
      high = middle
    }
  }
  const s = (low + high) / 2
  return ((ay * s + by) * s + cy) * s
}

/**
 * The progress of `steps(count, position)` at `t`. `isBefore` is the before flag of CSS Easing: `t`
 * is approached from below, so landing exactly on a jump takes the value before it.
 */
function getStepsProgress(count: number, position: StepPosition, t: number, isBefore: boolean) {
  const jumps = {
    'jump-both': count + 1,
    'jump-none': count - 1,
    'jump-start': count,
    'jump-end': count,
  }[position]
  const leading = position === 'jump-start' || position === 'jump-both' ? 1 : 0
  let step = Math.floor(t * count) + leading
  if (isBefore && (t * count) % 1 === 0) {
    step -= 1
  }
  return Math.min(Math.max(step, 0), jumps) / jumps
}

/**
 * The progress of the polyline `points` at `t`, read along the chord of the segment `t` falls in and
 * extrapolated past the ends. Two points sharing an input are a discontinuity: the later one wins.
 */
function getLinearProgress(points: LinearPoint[], t: number): number {
  const last = points.length - 1
  if (last < 0) {
    return 0
  }
  const atOrBefore = points.findLastIndex((point) => point.at <= t)
  const from = Math.min(Math.max(atOrBefore, 0), Math.max(last - 1, 0))
  const previous = points[from] as LinearPoint
  const next = points[from + Math.min(1, last)] as LinearPoint
  if (previous.at === next.at) {
    return next.value
  }
  return (
    previous.value + (next.value - previous.value) * ((t - previous.at) / (next.at - previous.at))
  )
}

/** The easing `text` describes; text that is not an easing throws a `TypeError`. */
function parseEasing(text: string): Easing {
  const parsed = fromCss(text)
  if (parsed === undefined) {
    throw new TypeError(`Not an easing: ${text}`)
  }
  return parsed
}

/**
 * The progress of an easing at `t`: 0 is the start value of the segment, 1 its end value.
 *
 * `t` is clamped to 0..1 but the answer is not: a spring, an overshoot or a wiggle leaving 0..1 is
 * what makes it that easing. `easing` is a description or CSS text (read with `fromCss`; text that
 * is not an easing throws a `TypeError`). `isBefore` is the before flag a `steps()` easing reads:
 * `t` is approached from below, as `progressAt` reports for an effect before its interval.
 */
export function evaluate(easing: Easing | string, t: number, isBefore = false): number {
  const resolved = typeof easing === 'string' ? parseEasing(easing) : easing
  const time = clampUnit(t)
  switch (resolved.kind) {
    case 'hold':
      return time >= 1 ? 1 : 0
    case 'bezier':
      return getBezierProgress(resolved.x1, resolved.y1, resolved.x2, resolved.y2, time)
    case 'steps':
      return getStepsProgress(resolved.count, resolved.position, time, isBefore)
    case 'linear':
      return getLinearProgress(resolved.points, time)
    default:
      return createPhysicsCurve(resolved).at(time)
  }
}
