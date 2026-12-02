import { alpha } from './alpha'
import { negate } from './calc'
import { codeAt } from '../text'

export const REFERENCE = 'var('

const HEX_PAIR = /^[0-9a-f]{2}$/i

/** The units that make a reference a time: `var(--x)ms` is `calc(var(--x) * 1ms)` when the value of `--x` is not known. */
const TIME_UNITS = new Set(['ms', 's'])

/**
 * The units that value repair reads after a reference (`var(--x)px`), longest first where one starts
 * another: each is a unit a `calc()` can multiply a number by. A unit must end there (`var(--x)pxa` is
 * left alone), and none is two hex digits, which are an opacity.
 */
const REPAIR_UNITS = [
  'ms',
  's',
  'px',
  'rem',
  'em',
  '%',
  'vmin',
  'vmax',
  'vh',
  'vw',
  'svh',
  'lvh',
  'dvh',
  'svw',
  'lvw',
  'dvw',
  'ch',
  'ex',
  'rlh',
  'lh',
  'cm',
  'mm',
  'in',
  'pt',
  'pc',
  'deg',
  'grad',
  'rad',
  'turn',
]

/** What may follow a number as its unit: letters or a percent sign, or nothing. */
const UNIT_TEXT = /^[a-z%]*$/i

/** Whether the character at `index` of `text` is a digit. */
function isDigitAt(text: string, index: number): boolean {
  // Past the end there is no code point, and no digit.
  const code = text.codePointAt(index) ?? 0
  return code >= 48 && code <= 57
}

/** The index after the digits of `text` that start at `index`. */
function skipDigits(text: string, index: number): number {
  let end = index
  while (isDigitAt(text, end)) end++
  return end
}

/** The index after an exponent (`e3`, `E-2`) that starts at `index`, or `index` when none does: an `e` with no digit after it starts a unit (`em`, `ex`). */
function skipExponent(text: string, index: number): number {
  if (text[index] !== 'e' && text[index] !== 'E') return index
  const digits = text[index + 1] === '+' || text[index + 1] === '-' ? index + 2 : index + 1
  return isDigitAt(text, digits) ? skipDigits(text, digits) : index
}

/**
 * The unit of `text` when it is a number with a unit after it, in lower case (`''` for a plain number);
 * undefined when it is not such a value. It is what the declared value of a token is when it is a
 * length, a time or a plain number.
 */
function readNumberUnit(text: string): string | undefined {
  const start = text.startsWith('+') || text.startsWith('-') ? 1 : 0
  const whole = skipDigits(text, start)
  const fraction = text[whole] === '.' ? skipDigits(text, whole + 1) : whole
  // A number has a digit, before the point or after it: `.` alone and no digits at all are not one.
  const hasDigits = whole > start || fraction > whole + 1
  if (!hasDigits) return undefined
  const unit = text.slice(skipExponent(text, fraction))
  return UNIT_TEXT.test(unit) ? unit.toLowerCase() : undefined
}

/** Whether the character code `code` can be part of an identifier: a letter, a digit, `-`, `_` or any non-ASCII character. NaN (past either end of the text) cannot. */
function isNameCode(code: number): boolean {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 45 ||
    code === 95 ||
    code >= 128
  )
}

/** Whether the character code `code` can start what follows a reference: a letter or a digit (two hex digits, or a unit) or `%`. NaN (past the end of the text) cannot. */
function isSuffixStart(code: number): boolean {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 37
  )
}

/** Whether the character at `index` is a minus that stands alone before a reference: at the start of the value, or after a space, a comma or `(`. */
function isLoneMinus(value: string, index: number): boolean {
  return value[index] === '-' && (index === 0 || ' ,('.includes(value[index - 1]))
}

/** The index just after the parenthesis that closes the one before `start`, or -1 when none does. */
function findClose(value: string, start: number): number {
  let depth = 1
  for (let index = start; index < value.length; index++) {
    if (value[index] === '(') depth++
    else if (value[index] === ')' && --depth === 0) return index + 1
  }
  return -1
}

/** What value repair reads and tells besides the value: the declared value of a variable, and where a form that it leaves is reported. */
interface RepairContext {
  /** The declared value of the variable `name` (`--x`), or undefined when it is not known. */
  readValue?: (name: string) => string | undefined
  /** Told, in a sentence, about a reference followed by a unit that is left as it is. */
  report?: (message: string) => void
  /** Gives the text a report starts with, the selector and the declaration: called only when a report is told. */
  owner: () => string
}

/** The unit at `index` of `value` (lowercase) that ends there, or undefined. */
function readUnit(value: string, index: number): string | undefined {
  for (const unit of REPAIR_UNITS) {
    const end = index + unit.length
    if (value.slice(index, end).toLowerCase() === unit && !isNameCode(codeAt(value, end))) {
      return unit
    }
  }
  return undefined
}

/** The declared value of the reference whose text inside `var(...)` is `inner`: the token's, else its fallback. */
function readDeclared(inner: string, context: RepairContext): string | undefined {
  const comma = inner.indexOf(',')
  const name = (comma === -1 ? inner : inner.slice(0, comma)).trim()
  return context.readValue?.(name) ?? (comma === -1 ? undefined : inner.slice(comma + 1).trim())
}

/**
 * The text of `reference` followed by `unit`: the reference alone when its value has that unit, a
 * `calc()` of the unit when it is a plain number (or, for a time, when it is not known), else undefined,
 * after `context.report` is told why.
 */
function repairUnit(
  reference: string,
  inner: string,
  unit: string,
  context: RepairContext
): string | undefined {
  const declared = readDeclared(inner, context)
  if (declared === undefined && TIME_UNITS.has(unit)) return `calc(${reference} * 1${unit})`
  const valueUnit = declared === undefined ? undefined : readNumberUnit(declared)
  if (valueUnit === unit) return reference
  if (valueUnit === '') return `calc(${reference} * 1${unit})`
  // The text of a report is made only when there is a report to give it to.
  if (context.report === undefined) return undefined
  const start = `${context.owner()}, which puts "${unit}" after ${reference}, whose value`
  const end = 'it is left as it is, and the browser drops it.'
  let problem = `${declared} has another unit: ${end} Write the value in ${unit}, or the reference alone.`
  if (declared === undefined) {
    problem = `is not known (no token of the theme has it): ${end} Write calc(${reference} * 1${unit}) for a number, or the reference alone for a length.`
  } else if (valueUnit === undefined) {
    problem = `${declared} is not a number: ${end} Write the reference alone.`
  }
  context.report(`${start} ${problem}`)
  return undefined
}

/**
 * `reference` with what follows it at `index` taken in, and where the rest of the value starts: two hex
 * digits of alpha are what `alpha()` writes for that opacity, a unit is taken in as `repairUnit` says.
 * The digits or the unit must end there: `var(--x)1Fa` is left alone.
 */
function repairSuffix(
  value: string,
  index: number,
  reference: string,
  inner: string,
  context: RepairContext
): [string, number] {
  // A suffix starts with a hex digit, a letter or `%`: any other character leaves the reference alone.
  if (!isSuffixStart(codeAt(value, index))) return [reference, index]
  const pair = value.slice(index, index + 2)
  if (HEX_PAIR.test(pair) && !isNameCode(codeAt(value, index + 2))) {
    return [String(alpha(reference, Number.parseInt(pair, 16) / 255)), index + 2]
  }
  const unit = readUnit(value, index)
  const repaired = unit === undefined ? undefined : repairUnit(reference, inner, unit, context)
  return repaired === undefined ? [reference, index] : [repaired, index + (unit as string).length]
}

/**
 * `value` with the string forms of token maths that are never valid CSS rewritten: a reference followed
 * by two hex digits (`var(--x)1F`) as `alpha()` writes it, a minus before a reference (`-var(--x)`) as
 * `negate()` writes it, and a reference followed by a unit (`var(--x)px`, `var(--x)ms`) as `repairUnit`
 * says. A reference may have a fallback, which is repaired too. Any other text is kept as it is.
 */
export function repairValue(value: string, context: RepairContext): string {
  let repaired = ''
  let from = 0
  let index = value.indexOf(REFERENCE)
  while (index !== -1) {
    const hasMinus = isLoneMinus(value, index - 1)
    // `xvar(` is another function: what is inside it is read on.
    if (isNameCode(codeAt(value, index - 1)) && !hasMinus) {
      index = value.indexOf(REFERENCE, index + REFERENCE.length)
      continue
    }
    const close = findClose(value, index + REFERENCE.length)
    if (close === -1) break
    const inner = value.slice(index + REFERENCE.length, close - 1)
    const repairedInner = repairValue(inner, context)
    const reference = `${REFERENCE}${repairedInner})`
    const [text, end] = repairSuffix(value, close, reference, repairedInner, context)
    const start = hasMinus ? index - 1 : index
    repaired += value.slice(from, start) + (hasMinus ? String(negate(text)) : text)
    from = end
    index = value.indexOf(REFERENCE, end)
  }
  return repaired + value.slice(from)
}
