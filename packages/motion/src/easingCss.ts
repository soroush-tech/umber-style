import type { Easing, LinearPoint, StepPosition } from './easing'
import { formatExact, formatNumber, formatSampled } from './number'
import { createPhysicsCurve } from './physics'
import { sampleLinear } from './sampleLinear'

/** `linear(v a%, ...)` from stops, each number written with `format`. */
function writeLinear(points: LinearPoint[], format: (value: number) => string): string {
  const stops = points.map(({ value, at }) => `${format(value)} ${format(at * 100)}%`)
  return `linear(${stops.join(', ')})`
}

const clampUnit = (value: number): number => Math.min(Math.max(value, 0), 1)

/**
 * The CSS `<easing-function>` text of an easing.
 *
 * The four physics kinds have no CSS spelling of their own, so each is sampled into a `linear()`
 * ramp. `hold` is `steps(1, end)`; steps are always written in the `jump-*` form; a bezier's x
 * values are clamped to 0..1.
 */
export function toCss(easing: Easing): string {
  switch (easing.kind) {
    case 'hold':
      return 'steps(1, end)'
    case 'bezier': {
      const { x1, y1, x2, y2 } = easing
      return `cubic-bezier(${[clampUnit(x1), y1, clampUnit(x2), y2].map(formatExact).join(', ')})`
    }
    case 'steps':
      return `steps(${formatNumber(easing.count)}, ${easing.position})`
    case 'linear':
      return writeLinear(easing.points, formatExact)
    default: {
      const points = sampleLinear(createPhysicsCurve(easing)).map(([at, value]) => ({ value, at }))
      return writeLinear(points, formatSampled)
    }
  }
}

const KEYWORDS: Record<string, Easing> = {
  linear: { kind: 'bezier', x1: 0, y1: 0, x2: 1, y2: 1 },
  ease: { kind: 'bezier', x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 },
  'ease-in': { kind: 'bezier', x1: 0.42, y1: 0, x2: 1, y2: 1 },
  'ease-out': { kind: 'bezier', x1: 0, y1: 0, x2: 0.58, y2: 1 },
  'ease-in-out': { kind: 'bezier', x1: 0.42, y1: 0, x2: 0.58, y2: 1 },
  'step-start': { kind: 'steps', count: 1, position: 'jump-start' },
  'step-end': { kind: 'hold' },
}

/** A jump position keyword, including the two older spellings. */
const POSITIONS: Record<string, StepPosition> = {
  start: 'jump-start',
  'jump-start': 'jump-start',
  end: 'jump-end',
  'jump-end': 'jump-end',
  'jump-none': 'jump-none',
  'jump-both': 'jump-both',
}

const NUMBER_PATTERN = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/

/** A number as the reference reads it: empty text is 0, text that is not a decimal is `NaN`. */
function readNumber(text: string): number {
  const trimmed = text.trim()
  if (trimmed === '') {
    return 0
  }
  return NUMBER_PATTERN.test(trimmed) ? Number(trimmed) : Number.NaN
}

/** A stop before its input is known: `at` is a fraction, or `undefined` for a gap. */
export interface LinearStop {
  value: number
  at?: number | undefined
}

/**
 * Fills the missing inputs of `linear()` stops, in the order CSS says and no other: the ends default
 * to 0 and 1, every input is raised to at least the highest before it, and each run of gaps is spread
 * evenly between the inputs that bracket it. `undefined` for fewer than two stops.
 */
export function fillLinearStops(stops: LinearStop[]): LinearPoint[] | undefined {
  if (stops.length < 2) {
    return undefined
  }
  const inputs = stops.map((stop) => stop.at)
  inputs[0] ??= 0
  inputs[inputs.length - 1] ??= 1
  let highest = 0
  const raised = inputs.map((input) => {
    if (input === undefined) {
      return undefined
    }
    highest = Math.max(input, highest)
    return highest
  })
  let index = 1
  while (index < raised.length) {
    if (raised[index] !== undefined) {
      index += 1
      continue
    }
    let end = index
    while (raised[end] === undefined) {
      end += 1
    }
    const from = raised[index - 1] as number
    const to = raised[end] as number
    const span = end - (index - 1)
    for (let gap = index; gap < end; gap += 1) {
      raised[gap] = from + (to - from) * ((gap - index + 1) / span)
    }
    index = end
  }
  return stops.map((stop, position) => ({ value: stop.value, at: raised[position] as number }))
}

/**
 * The stops of a `linear(...)` argument list. A stop is a number with zero, one or two percentages,
 * and two percentages emit two points with the same value, which is how CSS spells a flat run.
 */
function readLinear(list: string): LinearPoint[] | undefined {
  const stops: LinearStop[] = []
  for (const stop of list.split(',')) {
    const [first, ...rest] = stop.trim().split(/\s+/)
    const value = readNumber(first as string)
    const inputs = rest.map((word) =>
      word.endsWith('%') ? readNumber(word.slice(0, -1)) / 100 : Number.NaN
    )
    if (
      stop.trim() === '' ||
      !Number.isFinite(value) ||
      inputs.length > 2 ||
      inputs.some(Number.isNaN)
    ) {
      return undefined
    }
    if (inputs.length === 0) {
      stops.push({ value })
    }
    for (const at of inputs) {
      stops.push({ value, at })
    }
  }
  return fillLinearStops(stops)
}

function readBezier(args: string): Easing | undefined {
  const numbers = args.split(',').map(readNumber)
  const [x1, y1, x2, y2] = numbers as [number, number, number, number]
  const isValid =
    numbers.length === 4 &&
    numbers.every(Number.isFinite) &&
    x1 >= 0 &&
    x1 <= 1 &&
    x2 >= 0 &&
    x2 <= 1
  return isValid ? { kind: 'bezier', x1, y1, x2, y2 } : undefined
}

function readSteps(args: string): Easing | undefined {
  const [countText, positionText = 'end', ...extra] = args.split(',')
  const count = readNumber(countText as string)
  const position = POSITIONS[positionText.trim()]
  if (position === undefined || extra.length > 0) {
    return undefined
  }
  const least = position === 'jump-none' ? 2 : 1
  if (!Number.isInteger(count) || count < least) {
    return undefined
  }
  return count === 1 && position === 'jump-end'
    ? { kind: 'hold' }
    : { kind: 'steps', count, position }
}

/**
 * The easing a CSS `<easing-function>` names, or `undefined` for text that is not one.
 *
 * `steps(1, jump-end)` comes back as `hold`, the spelling `toCss` writes for it: the two are the
 * same curve.
 */
export function fromCss(css: string): Easing | undefined {
  const text = css.trim()
  const keyword = Object.hasOwn(KEYWORDS, text) ? KEYWORDS[text] : undefined
  if (keyword !== undefined) {
    return { ...keyword }
  }
  const call = /^([a-z-]+)\((.*)\)$/s.exec(text)
  if (call === null) {
    return undefined
  }
  const [, name, args] = call as unknown as [string, string, string]
  switch (name) {
    case 'cubic-bezier':
      return readBezier(args)
    case 'steps':
      return readSteps(args)
    case 'linear': {
      const points = readLinear(args)
      return points === undefined ? undefined : { kind: 'linear', points }
    }
    default:
      return undefined
  }
}
