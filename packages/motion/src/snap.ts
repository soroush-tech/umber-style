/**
 * A function that rounds a number to a multiple of `step` (a number above 0), or to the nearest of
 * `points` (a list with at least one number; the lower one when two are as near). A `RangeError` for a
 * step that is not a finite number above 0 and for no points.
 */
export function snap(step: number): (value: number) => number
export function snap(points: readonly number[]): (value: number) => number
export function snap(target: number | readonly number[]): (value: number) => number {
  if (typeof target === 'number') {
    if (!Number.isFinite(target) || target <= 0) {
      throw new RangeError('snap(): a step must be a finite number above 0.')
    }
    return (value) => Math.round(value / target) * target
  }
  if (target.length === 0) throw new RangeError('snap(): points must hold at least one number.')
  return (value) =>
    target.reduce((nearest, point) =>
      Math.abs(point - value) < Math.abs(nearest - value) ||
      (Math.abs(point - value) === Math.abs(nearest - value) && point < nearest)
        ? point
        : nearest
    )
}
