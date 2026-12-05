import { type AlphaColor, isAlphaColor } from './alpha'
import { isMarkedValue } from './markedValue'
import { isLiveValue, type LivePercent, type LiveValue } from '../theme'

/** The value of a key of a style: a CSS value, a falsy value that is left out, a list of values (one declaration each, in order), or a nested style. */
export type StyleValue =
  | string
  | number
  | AlphaColor
  | LiveValue<number | LivePercent>
  | null
  | undefined
  | false
  | readonly (string | number | AlphaColor | LiveValue<number | LivePercent>)[]
  | StyleObject

/** A style the serializer reads: CSS properties in camelCase or as written, selectors and at-rules, each to its value. */
export interface StyleObject {
  [key: string]: StyleValue
}

/** Whether `value` is a nested style object, not an array, an `alpha()` result, a live value or a plain value. */
export function isStyleObject(value: StyleValue): value is StyleObject {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !isAlphaColor(value) &&
    !isMarkedValue(value) &&
    !isLiveValue(value)
  )
}

/**
 * `style` for the web: a style written for both platforms has a `web` part, which is merged over the
 * rest, and a `native` part, which is dropped.
 */
function resolveWebParts(style: StyleObject): StyleObject {
  if (!('web' in style) && !('native' in style)) return style
  const { web, native: _native, ...rest } = style
  return isStyleObject(web) ? mergeStyles([rest, web]) : rest
}

/**
 * The label `label` written after the label `earlier`, joined by `-`: `Typography` then `Link` is
 * `Typography-Link`. A label that `earlier` already has, as a whole run of its `-`-separated parts, is
 * not written again, and an empty one adds nothing.
 */
export function joinLabels(earlier: string, label: string): string {
  if (earlier === '') return label
  if (label === '' || `-${earlier}-`.includes(`-${label}-`)) return earlier
  return `${earlier}-${label}`
}

/** The value of `key` once `value` is merged over `earlier`: two labels are joined, two objects merged, else `value`. */
function mergeValue(key: string, earlier: StyleValue, value: StyleValue): StyleValue {
  if (key === 'label' && typeof earlier === 'string' && typeof value === 'string') {
    return joinLabels(earlier, value)
  }
  return isStyleObject(earlier) && isStyleObject(value) ? mergeStyles([earlier, value]) : value
}

/**
 * Merges style objects left to right; a later key wins and moves to the end, except a nested block (a
 * key whose value is an object on both sides: an at-rule or a selector), which keeps the place where it
 * first appeared and has the later one merged into it by the same rules. A key whose value is `undefined`, `null` or `false` declares nothing, so it leaves an earlier
 * value of that key as it is: a parser that returns `{ width: undefined }` for a prop it was not given
 * does not erase the width of a style before it. Labels are not replaced: each is joined after the
 * labels before it (`joinLabels`), so the merged style names every style that has one, in order.
 */
export function mergeStyles(styles: readonly StyleObject[]): StyleObject {
  const merged: StyleObject = {}
  for (const style of styles) {
    const resolved = resolveWebParts(style)
    for (const key of Object.keys(resolved)) {
      const value = resolved[key]
      if (value === undefined || value === null || value === false) continue
      const earlier = merged[key]
      // A nested block written again keeps its first place, so a narrow media block written again does not
      // end up after a wider one. Any other key that is there moves to the end; a delete of one that is
      // not there changes nothing, and is slow.
      if (earlier !== undefined && !(isStyleObject(earlier) && isStyleObject(value))) {
        delete merged[key]
      }
      merged[key] = mergeValue(key, earlier, value)
    }
  }
  return merged
}

/** The label of `style` (its `label` key), or ''. */
export function readLabel(style: StyleObject): string {
  const { label } = style
  return typeof label === 'string' ? label : ''
}
