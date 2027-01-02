import { type AlphaColor, isAlphaColor } from './alpha'
import { type AnyLiveValue, isLiveValue } from '../theme'
import { isMarkedValue, type MarkedValue } from './markedValue'
import { applyPlugins, type CachePlugin, type ConditionalDeclarations } from './plugins'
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
  /** In development, told of a marked value that no plugin reads (so nothing is written for it): the property, its mark and the selector of the rule. */
  reportUnread?: (property: string, mark: string, selector: string) => void
  /** The plugins of the cache, in order: each declaration goes through them before it is written. */
  plugins?: readonly CachePlugin[]
  /** With plugins, only the declarations of this condition are written, in the rule itself (the steps of an animation); the other conditions are left out. */
  condition?: string
  /**
   * The value of an `animation` or `animation-name` declaration for each condition, when an animation it
   * names has another name under a condition; undefined when none has.
   */
  readAnimation?: (value: string) => AnimationValues | undefined
}

/** An `animation` whose steps are written otherwise under a condition: its value for each, and what wrote the steps beside the plugins. */
export interface AnimationValues {
  /** The value under each condition, by the condition. */
  readonly values: Readonly<Record<string, string>>
  /** The handlers of the marked values in the steps (`MarkedValue.handler`): their fallback is written for the declaration too. */
  readonly handlers: readonly CachePlugin[]
}

const NO_PLUGINS: readonly CachePlugin[] = []

/** The text of one declaration, after the plugins of `context` when it has some; one under `condition` goes to `conditional`. */
function toDeclaration(
  property: string,
  value: string,
  selector: string,
  context: CompileContext,
  conditional: ConditionalDeclarations | undefined,
  condition = ''
): string {
  const { plugins } = context
  if (plugins === undefined && condition === '') return `${property}:${value};`
  return applyPlugins(property, value, condition, {
    plugins: plugins ?? NO_PLUGINS,
    selector,
    condition: context.condition,
    conditional,
  })
}

/** The declarations that the plugins make of a marked value, each of its values written as the text of `name`; when no plugin reads it, those of its handler, and with none nothing, which `context.reportUnread` is told. */
function toMarkedDeclarations(
  key: string,
  name: string,
  item: MarkedValue,
  selector: string,
  context: CompileContext,
  conditional: ConditionalDeclarations | undefined
): string {
  const { plugins } = context
  const values: Record<string, string> = {}
  for (const [variant, each] of Object.entries(item.values)) {
    // A live value is its reference here too: it is no number, so it gets no unit.
    const given = isLiveValue(each) ? String(each) : each
    values[variant] = toValue(key, name, given, selector, context)
  }
  const { reportUnread } = context
  const unread =
    reportUnread && ((property: string, mark: string) => reportUnread(property, mark, selector))
  const target = {
    plugins: plugins ?? NO_PLUGINS,
    selector,
    unread,
    condition: context.condition,
    conditional,
    handler: item.handler,
  }
  return applyPlugins(name, { mark: item.mark, values }, '', target)
}

/** The declarations of an `animation` value: one for each condition when an animation it names has another name under it. */
function toAnimationDeclarations(
  name: string,
  value: string,
  selector: string,
  context: CompileContext,
  conditional: ConditionalDeclarations | undefined
): string {
  const read = (context.readAnimation as NonNullable<CompileContext['readAnimation']>)(value)
  if (read === undefined) return toDeclaration(name, value, selector, context, conditional)
  conditional?.handlers.push(...read.handlers)
  let text = ''
  for (const [condition, each] of Object.entries(read.values)) {
    text += toDeclaration(name, each, selector, context, conditional, condition)
  }
  return text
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

/** One item of a property's value: a value, a live value (written as its reference), an `alpha()` result, which is two declarations (the fallback, then the mix) or just the mix, or a value that only plugins read. */
type DeclaredItem = string | number | AlphaColor | MarkedValue | AnyLiveValue

/** The declarations of one item: a custom property takes any text, so a fallback would always win there, and is not written. */
function toItemDeclarations(
  key: string,
  name: string,
  given: DeclaredItem,
  selector: string,
  context: CompileContext,
  conditional?: ConditionalDeclarations
): string {
  // A live value is its reference, as the text of a template makes it.
  const item = isLiveValue(given) ? String(given) : given
  if (isAlphaColor(item)) {
    const hasFallback = context.hasColorFallbacks && !key.startsWith('--')
    const fallback = hasFallback
      ? toDeclaration(name, item.fallback, selector, context, conditional)
      : ''
    return fallback + toDeclaration(name, item.value, selector, context, conditional)
  }
  if (isMarkedValue(item)) {
    return toMarkedDeclarations(key, name, item, selector, context, conditional)
  }
  const value = toValue(key, name, item, selector, context)
  if (context.readAnimation !== undefined && (name === 'animation' || name === 'animation-name')) {
    return toAnimationDeclarations(name, value, selector, context, conditional)
  }
  return toDeclaration(name, value, selector, context, conditional)
}

/** The declarations of `items` under the property `name`; a function is never CSS, and is left out (with the development checks, `findInvalidValues` reports it). */
function toListDeclarations(
  key: string,
  name: string,
  items: readonly unknown[],
  selector: string,
  context: CompileContext,
  conditional?: ConditionalDeclarations
): string {
  let text = ''
  for (const item of items) {
    if (typeof item !== 'function') {
      text += toItemDeclarations(key, name, item as DeclaredItem, selector, context, conditional)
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
  context: CompileContext,
  conditional?: ConditionalDeclarations
): string {
  const { property, value, forValue, keys } = form
  if (value === undefined) {
    if (hasDeclared(style, keys)) return ''
    return toListDeclarations(key, property, items, selector, context, conditional)
  }
  // A form of a value is the same property: the author's values are `items`.
  return items.includes(forValue) && !items.includes(value)
    ? toDeclaration(property, value, selector, context, conditional)
    : ''
}

/** The standard declarations of one property: one for a value, one for each item of a fallback list. */
function toStandardDeclarations(
  key: string,
  name: string,
  value: DeclaredItem | readonly DeclaredItem[],
  selector: string,
  context: CompileContext,
  conditional: ConditionalDeclarations | undefined
): string {
  if (Array.isArray(value)) {
    return toListDeclarations(
      key,
      name,
      value as readonly unknown[],
      selector,
      context,
      conditional
    )
  }
  if (typeof value === 'function') return ''
  return toItemDeclarations(key, name, value as DeclaredItem, selector, context, conditional)
}

/**
 * The declarations of one property: one for a value, one for each item of a fallback list; with
 * `hasVendorPrefixes`, after the prefixed forms that a supported browser needs (`PREFIXED_FORMS`). With
 * plugins, a declaration that a plugin puts under a condition goes to `conditional`, in the same order.
 */
export function toDeclarations(
  key: string,
  value: DeclaredItem | readonly DeclaredItem[],
  style: StyleObject,
  selector: string,
  context: CompileContext,
  conditional?: ConditionalDeclarations
): string {
  const name = toPropertyName(key)
  const forms = context.hasVendorPrefixes ? PREFIXED_FORMS.get(name) : undefined
  if (forms === undefined) {
    return toStandardDeclarations(key, name, value, selector, context, conditional)
  }
  const items: readonly unknown[] = Array.isArray(value) ? (value as readonly unknown[]) : [value]
  let text = ''
  for (const form of forms) {
    text += toPrefixedDeclarations(key, form, items, style, selector, context, conditional)
  }
  return text + toStandardDeclarations(key, name, value, selector, context, conditional)
}
