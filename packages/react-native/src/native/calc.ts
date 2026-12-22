import { readConfigurationOptions } from '@umber-style/core/internal'
import { DEFAULT_REM_BASE, readNumber } from './units'

/** What arithmetic on tokens takes on React Native: a number, a numeric string, a percentage, or a length in `em` or an angle in `deg` as text. */
export type Operand = string | number

/** A percentage, as the platform takes it: `'50%'`. */
export type Percent = `${number}%`

/** A length in `em`, which keeps its unit: what `em()` writes. */
type Em = `${number}em`

/** An angle in degrees, which keeps its unit: what `deg()` and `turn()` write. */
type Deg = `${number}deg`

/** The unit a result keeps: none (a number), or the text after the number. */
type KeptUnit = '' | '%' | 'em' | 'deg'

/** A number with `em` or `deg`, once the white space around it is cut. */
const KEPT_UNIT_PATTERN = /^(-?(?:\d+(?:\.\d*)?|\.\d+))(em|deg)$/i

/** One operand of a sum, with the sign it has. */
interface Term {
  operand: Operand
  sign: 1 | -1
}

/** An operand that is read: its number, and the unit it keeps. */
interface Reading {
  value: number
  unit: KeptUnit
}

/** `value` rounded so that float noise (0.1 * 3) does not show; `-0` is `0`. */
export function tidy(value: number): number {
  return Math.round(value * 1e6) / 1e6 + 0
}

/** The error for a `value` that React Native cannot compute: the helper and the value are in the message. */
function createUnsupportedError(name: string, value: unknown): TypeError {
  return new TypeError(
    `@umber-style/react-native: ${name}() cannot compute ${JSON.stringify(value)}; it takes a number, a numeric string ("8", "8px", "1rem"), a percentage ("50%"), em ("1em") or degrees ("45deg"), and a percentage cannot be mixed with a number`
  )
}

/** The error for `operands` of a sum that have different units, one of them `em` or `deg`. */
function createMixedUnitsError(name: string, operands: readonly Operand[]): TypeError {
  const list = operands.map((operand) => JSON.stringify(operand)).join(', ')
  return new TypeError(
    `@umber-style/react-native: ${name}() cannot mix the units of ${list}; convert one side first, so that every operand has one unit`
  )
}

/** Throws unless `value` is a finite number. */
export function assertFinite(name: string, what: string, value: unknown): asserts value is number {
  if (typeof value !== 'number') {
    throw new TypeError(
      `@umber-style/react-native: ${name}(): ${what} must be a number, got ${typeof value}`
    )
  }
  if (!Number.isFinite(value)) {
    throw new RangeError(
      `@umber-style/react-native: ${name}(): ${what} must be finite, got ${value}`
    )
  }
}

/** The `remBase` of `configure`, else 16; the `remBase` of a `createStyle` is not seen here. */
export function readRemBase(): number {
  const { remBase } = readConfigurationOptions()
  return typeof remBase === 'number' ? remBase : DEFAULT_REM_BASE
}

/**
 * The number of `operand`, and the unit it keeps; anything else cannot be computed. `em` and `deg` are
 * kept; any other string is read as a style value is converted (`readNumber`): `rem` is its number times
 * the `remBase` of `configure`, as `useMediaQuery` reads it.
 */
function read(name: string, operand: unknown): Reading {
  if (typeof operand !== 'string') {
    assertFinite(name, 'a value', operand)
    return { value: operand, unit: '' }
  }
  const kept = KEPT_UNIT_PATTERN.exec(operand.trim())
  if (kept !== null) {
    return { value: Number.parseFloat(kept[1]), unit: kept[2].toLowerCase() as KeptUnit }
  }
  const reading = readNumber(operand)
  if (reading === undefined) throw createUnsupportedError(name, operand)
  if (reading.unit === 'rem') return { value: reading.value * readRemBase(), unit: '' }
  return { value: reading.value, unit: reading.unit === '%' ? '%' : '' }
}

/** `value` as a style takes it in `unit`: a number with no unit, else the text. */
function write(value: number, unit: KeptUnit): number | Percent | Em | Deg {
  return unit === '' ? tidy(value) : `${tidy(value)}${unit}`
}

/** `operand` multiplied or divided by `factor`, in the unit of `operand`. */
function scale(name: string, operand: Operand, factor: number, isDivision: boolean) {
  const { value, unit } = read(name, operand)
  assertFinite(name, isDivision ? 'the divisor' : 'the factor', factor)
  if (isDivision && factor === 0) {
    throw new RangeError(`@umber-style/react-native: ${name}(): the divisor must not be 0`)
  }
  return write(isDivision ? value / factor : value * factor, unit)
}

/** The sum of `terms`, all of one unit (a number 0 is of every unit). */
function sum(name: string, terms: readonly Term[]) {
  const readings = terms.map(({ operand, sign }) => ({ operand, sign, ...read(name, operand) }))
  // A percentage anywhere decides the unit, so that the error names the number mixed with it.
  const unit = readings.some((reading) => reading.unit === '%')
    ? '%'
    : (readings.find((reading) => reading.operand !== 0)?.unit ?? '')
  let total = 0
  for (const reading of readings) {
    if (reading.unit !== unit && reading.operand !== 0) {
      const isKept = readings.some((other) => other.unit === 'em' || other.unit === 'deg')
      if (!isKept) throw createUnsupportedError(name, reading.operand)
      const operands = terms.map((term) => term.operand)
      throw createMixedUnitsError(name, operands)
    }
    total += reading.sign * reading.value
  }
  return write(total, unit)
}

/** `value` times `factor`: a number for a number; a percentage, `em` and `deg` keep their unit. */
export function multiply(value: number, factor: number): number
export function multiply(value: Percent, factor: number): Percent
export function multiply(value: Em, factor: number): Em
export function multiply(value: Deg, factor: number): Deg
export function multiply(value: Operand, factor: number): number | Percent
export function multiply(value: Operand, factor: number): number | Percent | Em | Deg {
  return scale('multiply', value, factor, false)
}

/** `value` divided by `divisor`; a `divisor` of 0 throws a `RangeError`. */
export function divide(value: number, divisor: number): number
export function divide(value: Percent, divisor: number): Percent
export function divide(value: Em, divisor: number): Em
export function divide(value: Deg, divisor: number): Deg
export function divide(value: Operand, divisor: number): number | Percent
export function divide(value: Operand, divisor: number): number | Percent | Em | Deg {
  return scale('divide', value, divisor, true)
}

/** The sum of `values`, all of one unit: numbers, percentages, `em` or `deg`. */
export function add(...values: number[]): number
export function add(...values: Percent[]): Percent
export function add(...values: Em[]): Em
export function add(...values: Deg[]): Deg
export function add(...values: Operand[]): number | Percent
export function add(...values: Operand[]): number | Percent | Em | Deg {
  return sum(
    'add',
    values.map((operand) => ({ operand, sign: 1 as const }))
  )
}

/** `value` minus each of `values`, all of one unit. */
export function subtract(value: number, ...values: number[]): number
export function subtract(value: Percent, ...values: Percent[]): Percent
export function subtract(value: Em, ...values: Em[]): Em
export function subtract(value: Deg, ...values: Deg[]): Deg
export function subtract(value: Operand, ...values: Operand[]): number | Percent
export function subtract(value: Operand, ...values: Operand[]): number | Percent | Em | Deg {
  return sum('subtract', [
    { operand: value, sign: 1 },
    ...values.map((operand) => ({ operand, sign: -1 as const })),
  ])
}

/** `value` times -1: a negative margin from a token. */
export function negate(value: number): number
export function negate(value: Percent): Percent
export function negate(value: Em): Em
export function negate(value: Deg): Deg
export function negate(value: Operand): number | Percent
export function negate(value: Operand): number | Percent | Em | Deg {
  return scale('negate', value, -1, false)
}
