import type { PhysicsCurve } from './physics'

/** A point of a ramp: `[at, value]`. */
export type RampPoint = readonly [at: number, value: number]

/**
 * How far either stage may stray from the curve. Both may be off by this much, so the ramp is
 * within twice it: 0.001 of progress, below what a rendered pixel shows.
 */
const STAGE_TOLERANCE = 0.0005

/** The narrowest interval the refiner splits, so a corner cannot recurse forever. */
const MIN_WIDTH = 1e-6

/** Samples per oscillation the dense pass starts from. */
const PER_CYCLE = 32

/** The fewest oscillations the dense pass plans for, so a barely moving curve is still sampled. */
const MIN_CYCLES = 8

/** Where a chord is checked against the curve it replaces. */
const CHECKS = [0.25, 0.5, 0.75]

/** Splits `[a, b]` until a chord follows the curve, appending ascending points and never `a`. */
function split(
  curve: PhysicsCurve,
  a: number,
  fa: number,
  b: number,
  fb: number,
  into: RampPoint[]
): void {
  const strays = CHECKS.some(
    (fraction) =>
      Math.abs(curve.at(a + fraction * (b - a)) - (fa + (fb - fa) * fraction)) > STAGE_TOLERANCE
  )
  if (strays && b - a > MIN_WIDTH) {
    const middle = (a + b) / 2
    const fm = curve.at(middle)
    split(curve, a, fa, middle, fm, into)
    split(curve, middle, fm, b, fb, into)
    return
  }
  into.push([b, fb])
}

/** Dense points that follow the curve everywhere: a grid scaled to its oscillation, plus its corners, bisected. */
function refine(curve: PhysicsCurve, start: RampPoint): RampPoint[] {
  const base = Math.floor(PER_CYCLE * Math.max(Math.ceil(curve.cycles), MIN_CYCLES))
  const grid = Array.from({ length: base }, (_, index) => (index + 1) / base)
  const times = [...grid, ...curve.breaks]
    .sort((a, b) => a - b)
    .filter((time, index, all) => index === 0 || time !== all[index - 1])
  const points: RampPoint[] = []
  let previous = start
  for (const time of times) {
    const value = curve.at(time)
    split(curve, previous[0], previous[1], time, value, points)
    previous = [time, value]
  }
  return points
}

/** Whether the chord from `anchor` to `point` stays within tolerance of every point between. */
function holdsChord(anchor: RampPoint, point: RampPoint, between: RampPoint[]): boolean {
  return between.every(([at, value]) => {
    const along = (at - anchor[0]) / (point[0] - anchor[0])
    return Math.abs(value - (anchor[1] + (point[1] - anchor[1]) * along)) <= STAGE_TOLERANCE
  })
}

/**
 * `curve` as the fewest `[at, value]` points whose polyline still follows it, within 0.001.
 *
 * Two stages: `refine` finds points that follow the curve everywhere, then a greedy pass drops every
 * point a straight line already covers, which keeps the ramp of a long-settling spring short.
 */
export function sampleLinear(curve: PhysicsCurve): RampPoint[] {
  const start: RampPoint = [0, curve.at(0)]
  const kept: RampPoint[] = [start]
  let anchor = start
  let last = start
  let between: RampPoint[] = []
  for (const point of refine(curve, start)) {
    if (last !== anchor) {
      between.push(last)
    }
    if (!holdsChord(anchor, point, between)) {
      kept.push(last)
      anchor = last
      between = []
    }
    last = point
  }
  kept.push(last)
  return kept
}
