import { mergeDeep, type DeepPartial, type SharedLength, type SharedTheme } from '@umber-style/core'
import { isPlainObject } from '@umber-style/core/internal'
import { toLength } from './units'

/** The top-level theme keys whose values are lengths when no `lengthKeys` option is given: the default of the web. */
export const DEFAULT_LENGTH_KEYS = ['space', 'sizes', 'radii', 'fontSizes', 'borderWidths'] as const

/** A theme value under a length key as React Native holds it: `SharedLength` of the core, under the name of this binding. */
export type NativeLength<V> = SharedLength<V>

/** The theme `T` as React Native holds it: `SharedTheme` of the core, under the name of this binding. */
export type NativeTheme<T> = SharedTheme<T>

/** `node` with each string that is a length (`px`, `rem` or no unit) a number; `node` itself when nothing changes. */
function convertLengths(node: unknown, remBase: number): unknown {
  if (typeof node === 'string') return toLength(node, remBase) ?? node
  const isArray = Array.isArray(node)
  if (!isArray && !isPlainObject(node)) return node
  const source = node as Record<string, unknown>
  let copy: Record<string, unknown> | undefined
  for (const key of Object.keys(source)) {
    const value = source[key]
    const converted = convertLengths(value, remBase)
    // A copy keeps the other members of an array as well (`space.small` next to the items).
    if (converted === value) continue
    copy ??= Object.assign(isArray ? [] : {}, source)
    copy[key] = converted
  }
  return copy ?? node
}

/**
 * `theme` as React Native holds it: under each of `lengthKeys` (top-level keys), every string that is a
 * length becomes a number, `rem` times `remBase`. Nothing else is touched (`breakpoints` and its helper
 * functions included), and a theme with nothing to convert is returned as it is.
 */
export function toNativeTheme<T extends object>(
  theme: T,
  lengthKeys: readonly string[],
  remBase: number
): NativeTheme<T> {
  const source = theme as Record<string, unknown>
  let changes: Record<string, unknown> | undefined
  for (const key of lengthKeys) {
    const converted = convertLengths(source[key], remBase)
    if (converted === source[key]) continue
    changes ??= {}
    changes[key] = converted
  }
  return (changes ? mergeDeep(theme, changes as DeepPartial<T>) : theme) as NativeTheme<T>
}
