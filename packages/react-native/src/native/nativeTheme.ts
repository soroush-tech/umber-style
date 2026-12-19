import { mergeDeep, type DeepPartial, type SharedLength, type SharedTheme } from '@umber-style/core'
import { isPlainObject } from '@umber-style/core/internal'
import { readNumber, toLength } from './units'

/** The top-level theme keys whose values are lengths when no `lengthKeys` option is given: the default of the web. */
export const DEFAULT_LENGTH_KEYS = ['space', 'sizes', 'radii', 'fontSizes', 'borderWidths'] as const

/** A theme value under a length key as React Native holds it: `SharedLength` of the core, under the name of this binding. */
export type NativeLength<V> = SharedLength<V>

/** The theme `T` as React Native holds it: `SharedTheme` of the core, under the name of this binding. */
export type NativeTheme<T> = SharedTheme<T>

/**
 * `text` as a number when it is a length: under a length key (`isLengthKey`) a number in `px`, `rem` or
 * with no unit, anywhere else only a whole `'<number>px'` or `'<number>rem'` (what `px()` and `rem()` of
 * the web give); undefined when it stays a string.
 */
function readLength(text: string, isLengthKey: boolean, remBase: number): number | undefined {
  if (isLengthKey) return toLength(text, remBase)
  const unit = readNumber(text)?.unit
  return unit === 'px' || unit === 'rem' ? toLength(text, remBase) : undefined
}

/** A copy of the array or object `source` with `changes` (by key) in place of its members, its non-enumerable members (a helper function) kept. */
function copyWith(source: object, changes: Record<string, unknown>): unknown {
  const descriptors = Object.getOwnPropertyDescriptors(source)
  for (const key of Object.keys(changes)) {
    descriptors[key] = { value: changes[key], writable: true, enumerable: true, configurable: true }
  }
  return Object.defineProperties(Array.isArray(source) ? [] : {}, descriptors)
}

/** `node` with each string that is a length a number; `node` itself when nothing changes. */
function convertLengths(node: unknown, isLengthKey: boolean, remBase: number): unknown {
  if (typeof node === 'string') return readLength(node, isLengthKey, remBase) ?? node
  if (!Array.isArray(node) && !isPlainObject(node)) return node
  const source = node as Record<string, unknown>
  let changes: Record<string, unknown> | undefined
  for (const key of Object.keys(source)) {
    const value = source[key]
    const converted = convertLengths(value, isLengthKey, remBase)
    if (converted === value) continue
    changes ??= {}
    changes[key] = converted
  }
  return changes ? copyWith(source, changes) : node
}

/**
 * `theme` as React Native holds it: every string that is a whole `'<number>px'` or `'<number>rem'`
 * becomes a number (`rem` times `remBase`), at any depth, whatever its key (what `px()` and `rem()` of
 * the web write). Under each of `lengthKeys` (top-level keys) a number with no unit is one too. Nothing
 * else is touched (`breakpoints` and its helper functions included), and a theme with nothing to convert
 * is returned as it is.
 */
export function toNativeTheme<T extends object>(
  theme: T,
  lengthKeys: readonly string[],
  remBase: number
): NativeTheme<T> {
  const source = theme as Record<string, unknown>
  let changes: Record<string, unknown> | undefined
  for (const key of Object.keys(source)) {
    const converted = convertLengths(source[key], lengthKeys.includes(key), remBase)
    if (converted === source[key]) continue
    changes ??= {}
    changes[key] = converted
  }
  return (changes ? mergeDeep(theme, changes as DeepPartial<T>) : theme) as NativeTheme<T>
}
