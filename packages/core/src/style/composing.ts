import { composing, type MarkedValue, readComposedKey } from './markedValue'
import type { StyleObject } from './mergeStyles'

/**
 * `found` with the composing values of `value` added, a style or a list of styles, in order: undefined
 * while there is none. A composing value is one at the top level of a style (and of its `web` part, which
 * is merged into it): nested blocks are not searched. A sheet entry and a class name hold none here:
 * their style is read by the caller.
 */
export function findComposing(value: unknown, found?: MarkedValue[]): MarkedValue[] | undefined {
  if (typeof value !== 'object' || value === null) return found
  if (Array.isArray(value)) {
    for (const item of value) found = findComposing(item, found)
    return found
  }
  for (const key in value) {
    const item = (value as Record<string, unknown>)[key]
    if (typeof item !== 'object' || item === null) continue
    if (readComposedKey(item) !== undefined) {
      found ??= []
      found.push(item as MarkedValue)
    } else if (key === 'web') found = findComposing(item, found)
  }
  return found
}

/** The composing values of the merged style `merged`; undefined with none, and before any was made. */
export function searchStyle(merged: StyleObject): readonly MarkedValue[] | undefined {
  return composing.isUsed ? findComposing(merged) : undefined
}

/**
 * The style that is compiled for the merged style `merged`, which holds `found` (`searchStyle`): what the
 * `finish` of each makes of it, each given what the one before gave; `merged` itself with none.
 */
export function finishStyle(
  merged: StyleObject,
  found: readonly MarkedValue[] | undefined
): StyleObject {
  if (found === undefined) return merged
  return found.reduce((style, { finish }) => (finish ? finish(style) : style), merged)
}

/**
 * What the composing values `found` of a style add to the hash of its class name, or '' with none: a
 * class with a composing value is not the class of a plain style that has the same rules, so that what a
 * class name is read back to does not depend on which of the two was made last.
 */
export function readCompositionKey(found: readonly MarkedValue[] | undefined): string {
  return found === undefined ? '' : found.map(readComposedKey).join('')
}
