import { type AlphaColor, isAlphaColor } from './alpha'
import { REFERENCE, repairValue } from './repairValue'
import type { StyleObject } from './mergeStyles'
import type { Scoping } from './scope'
import { PREFIXED_FORMS, type PrefixedForm } from './vendorPrefixes'

const UNITLESS = new Set([
  'animationIterationCount',
  'aspectRatio',
  'columnCount',
  'columns',
  'flex',
  'flexGrow',
  'flexShrink',
  'fontWeight',
  'gridArea',
  'gridColumn',
  'gridColumnEnd',
  'gridColumnStart',
  'gridRow',
  'gridRowEnd',
  'gridRowStart',
  'initialLetter',
  'lineHeight',
  'opacity',
  'order',
  'orphans',
  'scale',
  'tabSize',
  'widows',
  'zIndex',
  'zoom',
  'fillOpacity',
  'floodOpacity',
  'stopOpacity',
  'strokeDasharray',
  'strokeDashoffset',
  'strokeMiterlimit',
  'strokeOpacity',
  'strokeWidth',
])

/** The properties whose value is a time: a number is in milliseconds. */
const TIMES = new Set([
  'animationDelay',
  'animationDuration',
  'transitionDelay',
  'transitionDuration',
])

const propertyNames = new Map<string, string>()

/** The CSS name of a style key: kebab-case, custom properties as written. */
function toPropertyName(key: string): string {
  if (key.startsWith('--')) return key
  let name = propertyNames.get(key)
  if (name === undefined) {
    name = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).replace(/^ms-/, '-ms-')
    propertyNames.set(key, name)
  }
  return name
}

/** How many values the memo of repaired values holds before it is emptied: a bound on its memory. */
export const REPAIR_MEMO_LIMIT = 10_000

/** What the compiler is given besides the style: how an `alpha()` value is written, whether string forms of token maths are repaired and with what, and how a condition is scoped. */
export interface CompileContext {
  /** Whether an `alpha()` value is written as its fallback, then its mix. */
  hasColorFallbacks: boolean
  /** Whether the string forms of token maths that are never valid CSS are rewritten. */
  hasValueRepair: boolean
  /** How a condition key is scoped. */
  scoping: Scoping
  /** The declared value of a variable, by name (`--x`): value repair reads the unit of a token from it. */
  readValue?: (name: string) => string | undefined
  /** Told about each reference followed by a unit that value repair leaves as it is. */
  report?: (message: string) => void
  /**
   * The repaired text of each value that value repair was given, by the value: the cache's, which it
   * empties when the declared values of its tokens change. It is read and written only when `report` is
   * none, and emptied when it holds `REPAIR_MEMO_LIMIT` values.
   */
  repairMemo?: Map<string, string>
  /** Whether a declaration that a supported browser needs in a prefixed form gets that form first (`PREFIXED_FORMS`). Default false. */
  hasVendorPrefixes?: boolean
}

/** A string value, repaired when value repair is on. */
function toStringValue(
  key: string,
  name: string,
  value: string,
  selector: string,
  context: CompileContext
): string {
  if (!context.hasValueRepair || !value.includes(REFERENCE) || key.startsWith('--')) return value
  const { readValue, report, repairMemo } = context
  const owner = () => `${selector} declares ${name}:${value}`
  if (report !== undefined || repairMemo === undefined) {
    return repairValue(value, { readValue, report, owner })
  }
  // With no report to give, what a value is repaired to depends on the declared values of the tokens
  // alone, and the cache empties the memo when they change (`registerValues`).
  let repaired = repairMemo.get(value)
  if (repaired === undefined) {
    repaired = repairValue(value, { readValue, owner })
    if (repairMemo.size >= REPAIR_MEMO_LIMIT) repairMemo.clear()
    repairMemo.set(value, repaired)
  }
  return repaired
}

/**
 * The CSS text of one declared value of the property `name`: a number is a time in `ms` (0 too: a time
 * needs its unit), or a length in `px` unless it is 0 or the property takes a plain number. With
 * `hasValueRepair` a string that holds a reference, outside a custom property, has its string forms of
 * token maths rewritten.
 */
function toValue(
  key: string,
  name: string,
  value: string | number,
  selector: string,
  context: CompileContext
): string {
  if (typeof value === 'string') return toStringValue(key, name, value, selector, context)
  if (TIMES.has(key)) return `${value}ms`
  const hasUnit = value !== 0 && !key.startsWith('--') && !UNITLESS.has(key)
  return hasUnit ? `${value}px` : String(value)
}

/** One item of a property's value: a value, or an `alpha()` result, which is two declarations (the fallback, then the mix) or just the mix. */
type DeclaredItem = string | number | AlphaColor

/** The declarations of one item: a custom property takes any text, so a fallback would always win there, and is not written. */
function toItemDeclarations(
  key: string,
  name: string,
  item: DeclaredItem,
  selector: string,
  context: CompileContext
): string {
  if (!isAlphaColor(item)) return `${name}:${toValue(key, name, item, selector, context)};`
  const hasFallback = context.hasColorFallbacks && !key.startsWith('--')
  const fallback = hasFallback ? `${name}:${item.fallback};` : ''
  return `${fallback}${name}:${item.value};`
}

/** The declarations of `items` under the property `name`; a function is never CSS, and is left out (with the development checks, `findInvalidValues` reports it). */
function toListDeclarations(
  key: string,
  name: string,
  items: readonly unknown[],
  selector: string,
  context: CompileContext
): string {
  let text = ''
  for (const item of items) {
    if (typeof item !== 'function') {
      text += toItemDeclarations(key, name, item as DeclaredItem, selector, context)
    }
  }
  return text
}

/** Whether `style` declares one of `keys` (the spellings of one property): a value that declares nothing does not count. */
function hasDeclared(style: StyleObject, keys: readonly string[]): boolean {
  return keys.some((key) => {
    const value = style[key]
    return value !== undefined && value !== null && value !== false
  })
}

/** The declaration of `form` for `items`, unless the author wrote it in `style` already, or no item needs it. */
function toPrefixedDeclarations(
  key: string,
  form: PrefixedForm,
  items: readonly unknown[],
  style: StyleObject,
  selector: string,
  context: CompileContext
): string {
  const { property, value, forValue, keys } = form
  if (value === undefined) {
    if (hasDeclared(style, keys)) return ''
    return toListDeclarations(key, property, items, selector, context)
  }
  // A form of a value is the same property: the author's values are `items`.
  return items.includes(forValue) && !items.includes(value) ? `${property}:${value};` : ''
}

/**
 * The declarations of one property: one for a value, one for each item of a fallback list; with
 * `hasVendorPrefixes`, after the prefixed forms that a supported browser needs (`PREFIXED_FORMS`).
 */
export function toDeclarations(
  key: string,
  value: DeclaredItem | readonly DeclaredItem[],
  style: StyleObject,
  selector: string,
  context: CompileContext
): string {
  const name = toPropertyName(key)
  const isList = Array.isArray(value)
  let standard = ''
  if (isList)
    standard = toListDeclarations(key, name, value as readonly unknown[], selector, context)
  else if (typeof value !== 'function') {
    standard = toItemDeclarations(key, name, value as DeclaredItem, selector, context)
  }
  const forms = context.hasVendorPrefixes ? PREFIXED_FORMS.get(name) : undefined
  if (forms === undefined) return standard
  const items: readonly unknown[] = isList ? (value as readonly unknown[]) : [value]
  let prefixedText = ''
  for (const form of forms) {
    prefixedText += toPrefixedDeclarations(key, form, items, style, selector, context)
  }
  return prefixedText + standard
}
