import type { Cache } from '../cacheTypes'
import { readPageNonce } from './documentNonce'
import { createThemeRule } from './theme'

const BRAND = Symbol.for('umber-style.live-value')
const UNIT_PATTERN = /^(?:%|[a-z]+)$/i
const TEXT_PREFIX = 'A live value of text'
// A semicolon, braces, `!`, a backslash, a line break, the start of a comment, and `<`: a server writes
// the reference into a `<style>` element, which `</style>` would close.
const FORBIDDEN_PATTERN = /[;{}!<\\\n\r\f]|\/\*/
const PERCENT_PATTERN = /^(-?(?:\d+(?:\.\d*)?|\.\d+))%$/

/** A percentage written as text: a number and `%`. */
export type LivePercent = `${number}%`

/**
 * A value that a style reads through a CSS variable: in a style it is the reference to the variable
 * (`${value}`, or an operand of `add`, `subtract`, `multiply`, `divide`, `negate`), so that the class is
 * the same whatever the value holds; `get()` returns the number it holds now. Arithmetic on it is a type
 * error: it is not a number.
 */
export interface LiveValue<V extends number | string = number> {
  /** What the value holds now: the number; for a value made from a percentage (`'10%'`) the percentage as text; for a text value the text. */
  get(): V
  /** The reference to the variable, with the first value as its fallback: `var(--<prefix>-value-<id>, 0)`. */
  toString(): string
}

/** What a value holds of its own: the name of its variable, the reference, its unit and its number now. */
interface LiveData {
  readonly name: string
  readonly reference: string
  readonly unit: string
  /** Whether the value was made from a percentage, so `get()` and the setter read and write it as text. */
  readonly isText: boolean
  /** The number, or, for a text value (`createLiveText`), the text. */
  current: number | string
}

/** A live value of any kind: a number, a percentage as text or CSS text. */
export type AnyLiveValue = LiveValue<number | string>

/** The one `get` and `toString` that every value shares: making a value makes no function. */
const LIVE_PROTOTYPE = {
  [BRAND]: true,
  get(this: LiveData): number | string {
    return this.isText && typeof this.current === 'number' ? `${this.current}%` : this.current
  },
  toString(this: LiveData): string {
    return this.reference
  },
}

/** Whether `value` was made by `createLiveValue` (of any copy of the core). */
export function isLiveValue(value: unknown): value is AnyLiveValue {
  return typeof value === 'object' && value !== null && BRAND in value
}

/** Throws unless `value` is a finite number. */
function assertNumber(value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`useStyleValue(): a value must be a finite number, got ${String(value)}.`)
  }
}

/** Whether every quote, parenthesis and bracket of `text` is closed, in order. */
function hasClosedBrackets(text: string): boolean {
  const closers: string[] = []
  let quote = ''
  for (const char of text) {
    if (quote !== '') {
      if (char === quote) quote = ''
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '(') {
      closers.push(')')
    } else if (char === '[') {
      closers.push(']')
    } else if ((char === ')' || char === ']') && closers.pop() !== char) {
      return false
    }
  }
  return quote === '' && closers.length === 0
}

/**
 * Throws a `TypeError` unless `text` is one declaration value that cannot end its declaration: not empty,
 * with none of `;`, `{`, `}`, `!`, a backslash, a line break or `/*`, and with its quotes, parentheses
 * and brackets closed in order. The text goes into class rules (in `var(<name>, <text>)`) and into the
 * rule of the variable, and what passes this can end neither.
 */
function assertDeclarationValue(text: unknown): asserts text is string {
  if (typeof text !== 'string' || text.trim() === '' || FORBIDDEN_PATTERN.test(text)) {
    throw new TypeError(`${TEXT_PREFIX} must be one declaration value, got ${String(text)}.`)
  }
  if (!hasClosedBrackets(text)) {
    throw new TypeError(`${TEXT_PREFIX} has quotes or brackets that are not closed, got ${text}.`)
  }
}

/** Whether `text` is a percentage as a live value takes it: a number and `%`, such as `'40%'`. */
export function isLivePercent(text: string): text is LivePercent {
  return PERCENT_PATTERN.test(text)
}

/** The number of a percentage given as text, or a `TypeError` for text that is not one. */
function readPercent(text: string): number {
  const match = PERCENT_PATTERN.exec(text)
  if (match === null) {
    throw new TypeError(
      `useStyleValue(): a percentage must be a number and %, such as "40%", got ${text}.`
    )
  }
  return Number(match[1])
}

/**
 * Makes a value of the variable `name` that holds `initial`, written with `unit` after it (none: the
 * number as it is, as the engine writes a number for any custom property). Its reference has the
 * first value as its fallback, so a page rendered with no rule for the variable shows it. A percentage
 * as text (`'10%'`) is the number with the unit `%`, and the value then reads and writes percentages
 * as text; a `unit` given with it is a `TypeError`. Throws a `TypeError` for a number that is not
 * finite and for a unit that is not `%` or letters.
 */
export function createLiveValue(name: string, initial: number, unit?: string): LiveValue
export function createLiveValue(name: string, initial: LivePercent): LiveValue<LivePercent>
export function createLiveValue(
  name: string,
  initial: number | LivePercent,
  unit?: string
): LiveValue<number | LivePercent>
export function createLiveValue(
  name: string,
  initial: number | LivePercent,
  unit = ''
): LiveValue<number | LivePercent> {
  const isText = typeof initial === 'string'
  if (isText && unit !== '') {
    throw new TypeError(
      `useStyleValue(): "${initial}" has its unit already; give the unit "${unit}" with a number, or leave it out.`
    )
  }
  const number = isText ? readPercent(initial) : initial
  const own = isText ? '%' : unit
  assertNumber(number)
  if (own !== '' && !UNIT_PATTERN.test(own)) {
    throw new TypeError(
      `useStyleValue(): the unit "${own}" is not one: use % or letters, such as px.`
    )
  }
  const data: LiveData = Object.create(LIVE_PROTOTYPE)
  Object.assign(data, {
    name,
    reference: `var(${name}, ${number}${own})`,
    unit: own,
    isText,
    current: number,
  })
  return data as unknown as LiveValue
}

/**
 * Makes a value of the variable `name` that holds `initial` as CSS text: a colour, a length with its unit,
 * a list (`10px 20px`). Its reference is `var(<name>, <initial>)`. Throws a `TypeError` for text that is
 * not one declaration value (see `assertDeclarationValue`).
 */
export function createLiveText(name: string, initial: string): LiveValue<string> {
  assertDeclarationValue(initial)
  const data: LiveData = Object.create(LIVE_PROTOTYPE)
  Object.assign(data, {
    name,
    reference: `var(${name}, ${initial})`,
    unit: '',
    isText: true,
    current: initial,
  })
  return data as unknown as LiveValue<string>
}

/** The reference of `value` to its variable, `var(<name>, <first value>)`: what a style writes for it, as text. */
export function readLiveReference(value: AnyLiveValue): string {
  return (value as unknown as LiveData).reference
}

/** The name of the variable of `value`. */
export function readLiveName(value: AnyLiveValue): string {
  return (value as unknown as LiveData).name
}

/** The text that the variable of `value` declares now: its number, then its unit. */
export function readLiveText(value: AnyLiveValue): string {
  const { current, unit } = value as unknown as LiveData
  return `${current}${unit}`
}

/**
 * Gives `value` the number `next`, and returns the text the variable declares then. A value made from a
 * percentage also takes a percentage as text (`'40%'`); a number keeps its unit; a text value takes text
 * that is one declaration value. Throws a `TypeError` for a number that is not finite, for text where the
 * value is a number or the text is not a percentage, and for a number or bad text where the value is text.
 */
export function writeLiveValue(value: AnyLiveValue, next: number | string): string {
  const data = value as unknown as LiveData
  if (typeof data.current === 'string') {
    assertDeclarationValue(next)
    data.current = next
    return next
  }
  const number = typeof next === 'string' && data.isText ? readPercent(next) : next
  assertNumber(number)
  data.current = number
  return readLiveText(value)
}

/** The rule of a value in a document: what changes its declaration in place, and what takes it away. */
export interface LiveRule {
  /** Declares `text` as the value of the variable, in the rule that is there. */
  set(text: string): void
  /** Removes the rule from its sheet; a second call does nothing. */
  remove(): void
}

const NO_RULE: LiveRule = { set: () => undefined, remove: () => undefined }

/**
 * The style element of the values of `prefix` in `page`: the one there, else one made in its head with
 * `nonce`, else the nonce of the page (`readPageNonce`), as the elements of the cache's own sheet.
 */
function findValuesElement(page: Document, prefix: string, nonce: string | undefined) {
  const key = `${prefix}-values`
  let element = page.head.querySelector<HTMLStyleElement>(`style[data-style="${key}"]`)
  if (element === null) {
    element = page.createElement('style')
    element.dataset.style = key
    const elementNonce = nonce ?? readPageNonce(page)
    // Set before the element is in the document, which is when a policy checks it.
    if (elementNonce !== undefined) element.setAttribute('nonce', elementNonce)
    page.head.appendChild(element)
  }
  return element
}

/**
 * Declares the variable of `value` with the number it holds, in a rule of its own on `:root`, in the
 * theme layer of `cache` (none without layers), and returns what changes the declaration in place. The
 * rule goes into the style element `data-style="<prefix>-values"` of the document of the cache, made
 * with the nonce of the cache (else of the page), written with `insertRule` so that a change touches that one declaration
 * and parses nothing. Without a document (a server) there is no rule: the fallback of the reference
 * stands for the first value.
 */
export function declareLiveValue(cache: Cache, value: AnyLiveValue): LiveRule {
  const page = cache.document
  if (page === undefined) return NO_RULE
  const name = readLiveName(value)
  const element = findValuesElement(page, cache.prefix, cache.nonce)
  const sheet = element.sheet as CSSStyleSheet
  // The rule goes in empty and the value is set on it, so that text is never part of the text of a rule.
  const text = createThemeRule(cache.prefix, cache.hasLayers, ':root', '')
  const outer = sheet.cssRules[sheet.insertRule(text, sheet.cssRules.length)]
  // In a layer the declaration is in the rule inside the layer block.
  const declared = (
    cache.hasLayers ? (outer as CSSGroupingRule).cssRules[0] : outer
  ) as CSSStyleRule
  declared.style.setProperty(name, readLiveText(value))
  let isRemoved = false
  return {
    set: (next) => declared.style.setProperty(name, next),
    remove: () => {
      if (isRemoved) return
      isRemoved = true
      const parent = outer.parentStyleSheet
      if (parent) parent.deleteRule(Array.prototype.indexOf.call(parent.cssRules, outer))
    },
  }
}
