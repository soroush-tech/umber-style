import {
  isAlphaColor,
  isMarkedValue,
  readComposedKey,
  readCondition,
  type StyleObject,
} from '../style'
import { isLiveValue } from '../theme'

/** A declared value that no CSS property takes, found by the engine on its own: the key it is under, and what it is. */
export interface InvalidValue {
  /** The key of the style it is under, as written (`width`, `backgroundColor`). */
  readonly key: string
  /** What the value is, for a message: `true`, `a function`, `NaN`, `an object in a list of values`. */
  readonly kind: string
}

/** What `value` is when it is of a kind that is never a CSS value, whatever the property; undefined for any other value. */
function describeKind(value: unknown): string | undefined {
  if (value === true) return 'true'
  if (typeof value === 'function') return 'a function'
  if (typeof value === 'number' && !Number.isFinite(value)) return String(value)
  return undefined
}

/** What an item of a list of values is when it is never a CSS value: a kind above, or an object that is not an `alpha()` result. */
function describeItem(item: unknown): string | undefined {
  if (typeof item === 'object' && item !== null && !isAlphaColor(item) && !isLiveValue(item)) {
    return 'an object in a list of values'
  }
  return describeKind(item)
}

/** Whether a key of a style declares nothing to check: the label, the native part, or an empty value. */
function isSkipped(key: string, value: unknown): boolean {
  // The native part of a shared style is not written on the web, and holds what React Native takes.
  if (key === 'label' || key === 'native') return true
  return value === null || value === undefined || value === false
}

/** Adds to `found` what `kind` names, when it names something. */
function addKind(key: string, kind: string | undefined, found: InvalidValue[]): void {
  if (kind !== undefined) found.push({ key, kind })
}

/** Adds to `found` the invalid value under one key: each item of a list, a nested rule at any depth, or the value itself. */
function addInvalidValue(key: string, value: unknown, found: InvalidValue[]): void {
  if (Array.isArray(value)) {
    for (const item of value) addKind(key, describeItem(item), found)
    return
  }
  if (
    typeof value === 'object' &&
    !isAlphaColor(value) &&
    !isMarkedValue(value) &&
    !isLiveValue(value)
  ) {
    addInvalidValues(value as StyleObject, found)
    return
  }
  addKind(key, describeKind(value), found)
}

/** Adds to `found` the invalid values of `style`, at any depth of its nested rules. */
function addInvalidValues(style: StyleObject, found: InvalidValue[]): void {
  for (const [key, value] of Object.entries(style)) {
    if (!isSkipped(key, value)) addInvalidValue(key, value, found)
  }
}

/**
 * The declared values of `style` (nested rules too) that the engine can tell are never valid CSS, for any
 * property: `true`, a function, a number that is not finite (`NaN`, `Infinity`), and an object in a list of
 * values. A word such as `light` is not one of them: whether a property takes a word is the browser's to say
 * (`findUnsupportedDeclarations`). An object under a key is a nested rule, and is not one of them either.
 */
export function findInvalidValues(style: StyleObject): InvalidValue[] {
  const found: InvalidValue[] = []
  addInvalidValues(style, found)
  return found
}

/** Adds to `found` each key under which `style` holds a composing value, at any depth; `isNested`, else its own keys are left out. */
function addNestedComposing(style: StyleObject, found: string[], isNested: boolean): void {
  for (const [key, value] of Object.entries(style)) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) continue
    if (readComposedKey(value) !== undefined) {
      if (isNested) found.push(key)
    } else if (!isMarkedValue(value) && !isAlphaColor(value) && !isLiveValue(value)) {
      addNestedComposing(value as StyleObject, found, true)
    }
  }
}

/**
 * The keys under which a nested rule of `style` holds a composing value: it is not composed there, as a
 * composing value is one at the top level of a style (`findComposing`).
 */
export function findNestedComposing(style: StyleObject): string[] {
  const found: string[] = []
  addNestedComposing(style, found, false)
  return found
}

const SCHEME_KEY = '@scheme '

/** Adds to `found` each key of `style`, at any depth, that starts as a scheme condition and names no scheme. */
function addUnknownSchemeKeys(style: StyleObject, found: string[]): void {
  for (const [key, value] of Object.entries(style)) {
    if (key.startsWith(SCHEME_KEY) && readCondition(key) === undefined) found.push(key)
    if (
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value) &&
      !isAlphaColor(value) &&
      !isLiveValue(value)
    ) {
      addUnknownSchemeKeys(value as StyleObject, found)
    }
  }
}

/**
 * The keys of `style` (nested rules too) that start with `@scheme ` and name neither `light` nor `dark`
 * (`@scheme blue`): the serializer writes such a key as an at-rule, which no browser knows.
 */
export function findUnknownSchemeKeys(style: StyleObject): string[] {
  const found: string[] = []
  addUnknownSchemeKeys(style, found)
  return found
}
