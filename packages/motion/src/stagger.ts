import type { Easing } from './easing'
import { evaluate } from './evaluate'

/** Where the wave starts: the first child, the last, the middle, or the child (or grid cell) at an index. */
export type StaggerFrom = 'first' | 'last' | 'center' | number

/** The options of `stagger`. */
export interface StaggerOptions {
  /** Milliseconds between one order and the next. A finite number, 0 or more. */
  step: number
  /** Where the wave starts. Default `'first'`. */
  from?: StaggerFrom
  /** Milliseconds every child waits before its own delay. Default 0. */
  startDelay?: number
  /** The easing the delays are spread along: CSS text or a description. Default: even steps. */
  ease?: Easing | string
  /** `[columns, rows]`: the children lie in a grid, filled row by row, and the order is a distance. */
  grid?: readonly [columns: number, rows: number]
}

/** The delay in milliseconds of the child at `index` of `count`. */
export type StaggerDelay = (index: number, count: number) => number

/** How far the child at `index` is from the start, in steps: the order of the design studio. */
function lineOrder(index: number, count: number, from: StaggerFrom): number {
  if (typeof from === 'number') {
    return Math.abs(index - from)
  }
  if (from === 'first') {
    return index
  }
  if (from === 'last') {
    return count - 1 - index
  }
  return Math.floor(Math.abs(index - (count - 1) / 2))
}

/** The column and row of a cell. */
function cellOf(cell: number, columns: number): [number, number] {
  return [cell % columns, Math.floor(cell / columns)]
}

/** The straight-line distance, in cells, from the cell `index` of a grid to where the wave starts. */
function gridOrder(
  index: number,
  count: number,
  from: StaggerFrom,
  [columns, rows]: readonly [number, number]
): number {
  const [startColumn, startRow] =
    from === 'center' ? [(columns - 1) / 2, (rows - 1) / 2] : cellOf(startOf(from, count), columns)
  const [column, row] = cellOf(index, columns)
  return Math.hypot(column - startColumn, row - startRow)
}

/** The index a grid wave starts from: the first cell, the last one, or the given index. */
function startOf(from: Exclude<StaggerFrom, 'center'>, count: number): number {
  if (from === 'first') return 0
  if (from === 'last') return count - 1
  return from
}

function assertCount(value: number, name: string, min: number): void {
  if (!Number.isInteger(value) || value < min) {
    throw new RangeError(`stagger: ${name} must be an integer of ${min} or more, got ${value}`)
  }
}

/**
 * Builds the function that gives the delay of each child of a list: `(index, count) => ms`.
 *
 * It is pure, so it fits a style function over a list:
 * `({ index, count }) => ({ animationDelay: stagger({ step: 80 })(index, count) })`.
 */
export function stagger(options: StaggerOptions): StaggerDelay {
  const { step, from = 'first', startDelay = 0, ease, grid } = options
  if (!Number.isFinite(step) || step < 0) {
    throw new RangeError(`stagger: step must be a finite number of 0 or more, got ${step}`)
  }
  if (grid !== undefined) {
    assertCount(grid[0], 'grid columns', 1)
    assertCount(grid[1], 'grid rows', 1)
  }
  const orderOf = (index: number, count: number): number =>
    grid === undefined ? lineOrder(index, count, from) : gridOrder(index, count, from, grid)

  return (index, count) => {
    assertCount(count, 'count', 1)
    if (!Number.isInteger(index) || index < 0 || index >= count) {
      throw new RangeError(`stagger: index must be an integer from 0 to ${count - 1}, got ${index}`)
    }
    const order = orderOf(index, count)
    if (ease === undefined) {
      return startDelay + order * step
    }
    let maxOrder = 0
    for (let at = 0; at < count; at += 1) {
      maxOrder = Math.max(maxOrder, orderOf(at, count))
    }
    if (maxOrder === 0) {
      return startDelay
    }
    return startDelay + evaluate(ease, order / maxOrder) * maxOrder * step
  }
}
