import { finishStyle, type MarkedValue, mergeStyles, searchStyle, type StyleObject } from '../style'
import { splitClassNames } from './classValues'

/** Whether one of the composing values `found` has a `carry`. */
export function hasCarry(found: readonly MarkedValue[] | undefined): boolean {
  return found !== undefined && found.some(({ carry }) => carry)
}

/**
 * What the `carry` of each of the composing values `found` brings from `earlier`, the classes under the
 * one that is being made; none when none has a `carry`. Each of those classes is read as it is compiled
 * (`finishStyle`), so that what one of them composed is there.
 */
export function readCarried(
  found: readonly MarkedValue[] | undefined,
  earlier: string,
  registered: ReadonlyMap<string, StyleObject>
): StyleObject[] {
  if (!hasCarry(found)) return []
  const styles = splitClassNames(earlier)
    .map((name) => registered.get(name))
    .filter((style) => style !== undefined)
  const merged = mergeStyles(styles.map((style) => finishStyle(style, searchStyle(style))))
  return (found as readonly MarkedValue[]).flatMap(({ carry }) => (carry ? [carry(merged)] : []))
}
