import { isAlphaColor } from './alpha'
import { readStandIn } from './standIn'
import { type AnyLiveValue, isLiveValue } from '../theme'

/** A live value as an operand: it holds a number, a percentage or CSS text. */
type Live = AnyLiveValue

/** A value of arithmetic on tokens: a CSS value (a reference such as `var(--space-2)`, a length) or a number. */
export type Operand = string | number

/** A literal length: a number and its unit. */
interface Length {
  value: number
  unit: string
}

/** One operand of a sum, with the sign it has. */
interface Term {
  operand: Operand
  sign: 1 | -1
}

/** `given` as an operand is read: a stand-in of `keyframes` as its path, a value of `useStyleValue` as the reference to its variable. */
function readOperand(given: unknown): unknown {
  return isLiveValue(given) ? String(given) : readStandIn(given)
}

const LENGTH_PATTERN = /^(-?(?:\d+(?:\.\d*)?|\.\d+))([a-z]+|%)$/i
const CALC_PREFIX = 'calc('

/** `value` rounded so that float noise (0.1 * 3) does not reach the CSS; `-0` is `0`. */
function tidy(value: number): number {
  return Math.round(value * 1e6) / 1e6 + 0
}

/** Throws unless `value` is a finite number; `what` names the argument in the message. */
function assertFinite(name: string, what: string, value: unknown): asserts value is number {
  if (typeof value !== 'number') {
    throw new TypeError(`${name}(): ${what} must be a number, got ${typeof value}`)
  }
  if (!Number.isFinite(value))
    throw new RangeError(`${name}(): ${what} must be finite, got ${value}`)
}

/** Throws unless `value` is a string or a finite number. */
function assertOperand(name: string, value: unknown): asserts value is Operand {
  if (isAlphaColor(value)) {
    throw new TypeError(
      `${name}(): an alpha() color is not a length or a number, so it cannot be an operand`
    )
  }
  if (typeof value !== 'string') assertFinite(name, 'a value', value)
}

/** The inside of `value` when the whole of it is one `calc(...)`, else undefined. */
function unwrapCalc(value: string): string | undefined {
  if (!value.startsWith(CALC_PREFIX) || !value.endsWith(')')) return undefined
  let depth = 0
  for (let index = CALC_PREFIX.length - 1; index < value.length; index += 1) {
    if (value[index] === '(') depth += 1
    if (value[index] === ')') depth -= 1
    // The first parenthesis closes before the end: `calc(a) + calc(b)` is not one calc.
    if (depth === 0 && index < value.length - 1) return undefined
  }
  return value.slice(CALC_PREFIX.length, -1)
}

/** `operand` as a part of a calc expression: a number is a length in px, an inner calc gets parentheses. */
function toTerm(operand: Operand): string {
  if (typeof operand === 'number') return `${tidy(operand)}px`
  const inner = unwrapCalc(operand)
  return inner === undefined ? operand : `(${inner})`
}

/** `operand` as a literal length (a number is in px), or undefined when it is not one. */
function toLength(operand: Operand): Length | undefined {
  if (typeof operand === 'number') return { value: operand, unit: 'px' }
  const match = LENGTH_PATTERN.exec(operand.trim())
  return match ? { value: Number.parseFloat(match[1]), unit: match[2].toLowerCase() } : undefined
}

type Operator = '*' | '/'

/** The units a factor of 0 keeps: what `em()`, `s()`, `deg()` and `turn()` write. A time with no unit is not valid CSS. */
const UNITS_KEPT_AT_ZERO = new Set(['em', 's', 'deg', 'turn'])

/** `value` times 0: the number 0, with the unit of `value` when it is one of `UNITS_KEPT_AT_ZERO`. */
function toZero(value: Operand): Operand {
  const unit = toLength(value)?.unit ?? ''
  return UNITS_KEPT_AT_ZERO.has(unit) ? `0${unit}` : 0
}

const OPERATIONS: Record<Operator, (value: number, factor: number) => number> = {
  '*': (value, factor) => value * factor,
  '/': (value, factor) => value / factor,
}

/** `value` (a stand-in of `keyframes` as its path, a value as its reference) multiplied or divided by `factor`, as a number, a literal length or a calc. */
function scale(name: string, given: Operand | Live, factor: number, operator: Operator): Operand {
  const value = readOperand(given)
  assertOperand(name, value)
  assertFinite(name, operator === '*' ? 'the factor' : 'the divisor', factor)
  if (factor === 0) {
    if (operator === '/') throw new RangeError(`${name}(): the divisor must not be 0`)
    return toZero(value)
  }
  if (factor === 1) return value
  if (typeof value === 'number') return tidy(OPERATIONS[operator](value, factor))
  const length = toLength(value)
  return length === undefined
    ? `${CALC_PREFIX}${toTerm(value)} ${operator} ${factor})`
    : `${tidy(OPERATIONS[operator](length.value, factor))}${length.unit}`
}

/** The sum of `terms` when they are all numbers, else undefined. */
function sumNumbers(terms: Term[]): number | undefined {
  let total = 0
  for (const { operand, sign } of terms) {
    if (typeof operand !== 'number') return undefined
    total += sign * operand
  }
  return tidy(total)
}

/** The sum of `terms` when they are literal lengths of one unit, else undefined. */
function sumLengths(terms: Term[]): string | undefined {
  const lengths = terms.map(({ operand }) => toLength(operand))
  const unit = lengths[0]?.unit
  let total = 0
  for (const [index, length] of lengths.entries()) {
    if (length === undefined || length.unit !== unit) return undefined
    total += terms[index].sign * length.value
  }
  return `${tidy(total)}${unit}`
}

/** `terms` as one calc: the first term, then each with its sign. */
function toCalc(terms: Term[]): string {
  const body = terms
    .map(({ operand, sign }, index) => {
      const term = toTerm(operand)
      if (index === 0) return term
      const operator = sign === 1 ? '+' : '-'
      return `${operator} ${term}`
    })
    .join(' ')
  return `${CALC_PREFIX}${body})`
}

/** `terms` added and subtracted, as a number, a literal length or one calc. */
function sum(terms: Term[]): Operand {
  if (terms.length === 1) return terms[0].operand
  return sumNumbers(terms) ?? sumLengths(terms) ?? toCalc(terms)
}

/** The terms of `values` with `sign`, without the zeros that change nothing; each is checked, a stand-in as its path, a value as its reference. */
function toTerms(name: string, given: readonly (Operand | Live)[], sign: 1 | -1): Term[] {
  const values = given.map((value) => readOperand(value))
  for (const value of values) assertOperand(name, value)
  return (values as Operand[]).filter((value) => value !== 0).map((operand) => ({ operand, sign }))
}

/** `value` times `factor`: a number for numbers, otherwise a CSS value that the browser computes. */
export function multiply(value: number, factor: number): number
export function multiply(value: Operand | Live, factor: number): Operand
export function multiply(value: Operand | Live, factor: number): Operand {
  return scale('multiply', value, factor, '*')
}

/** `value` divided by `divisor`; a `divisor` of 0 throws a `RangeError`. */
export function divide(value: number, divisor: number): number
export function divide(value: Operand | Live, divisor: number): Operand
export function divide(value: Operand | Live, divisor: number): Operand {
  return scale('divide', value, divisor, '/')
}

/** The sum of `values`; a number next to a string is a length in px. */
export function add(...values: number[]): number
export function add(...values: (Operand | Live)[]): Operand
export function add(...values: (Operand | Live)[]): Operand {
  const terms = toTerms('add', values, 1)
  return terms.length === 0 ? 0 : sum(terms)
}

/** `value` minus each of `values`; a number next to a string is a length in px. */
export function subtract(value: number, ...values: number[]): number
export function subtract(value: Operand | Live, ...values: (Operand | Live)[]): Operand
export function subtract(value: Operand | Live, ...values: (Operand | Live)[]): Operand {
  const first = readOperand(value)
  assertOperand('subtract', first)
  return sum([{ operand: first, sign: 1 }, ...toTerms('subtract', values, -1)])
}

/** `value` times -1: a negative margin from a token. */
export function negate(value: number): number
export function negate(value: Operand | Live): Operand
export function negate(value: Operand | Live): Operand {
  return scale('negate', value, -1, '*')
}
