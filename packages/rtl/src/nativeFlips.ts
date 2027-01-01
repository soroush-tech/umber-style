import { turnKey } from './nativeSides'
import { flipShadow } from './shadows'
import type { RtlOptions } from './switches'
import { flipTranslate } from './translate'

/** The direction a style is made for. */
export type NativeDirectionName = 'ltr' | 'rtl'

/** What the React Native binding tells `native` about the render. */
export interface NativeContext {
  /** The direction of the nearest `Direction`. */
  readonly dir: NativeDirectionName
  /** Whether the platform swaps `left` and `right` of `textAlign` itself (every component but a `TextInput`); it does not when left out. */
  readonly isAlignMirrored?: boolean
}

type Style = Record<string, unknown>

/** The switches of the flips that the platform does not do: all of them given, as `readSwitches` makes them. */
export type NativeSwitches = Required<RtlOptions>

/** The marked value of `dir()` (the values of its sides) or of `keep()` (its `value`). */
interface Directed {
  readonly mark: 'dir' | 'keep'
  readonly values: Partial<Record<NativeDirectionName | 'value', unknown>>
}

/** Whether `value` is the marked value of `dir()` or `keep()`: its mark and the values of its sides. */
function isDirected(value: unknown): value is Directed {
  if (typeof value !== 'object' || value === null) return false
  const { mark, values } = value as { mark?: unknown; values?: unknown }
  return (mark === 'dir' || mark === 'keep') && typeof values === 'object' && values !== null
}

/** The number or length `value` with the other sign; anything that is not a number or starts with one stays. */
function negate(value: unknown): unknown {
  if (typeof value === 'number') return 0 - value
  if (typeof value !== 'string' || Number.isNaN(Number.parseFloat(value))) return value
  if (value.startsWith('-')) return value.slice(1)
  return `-${value.startsWith('+') ? value.slice(1) : value}`
}

/** One function of a `transform` list (`{ translateX: 8 }`, `{ translate: [8, 2] }`) for the other side. */
function flipTransformEntry(entry: unknown): unknown {
  if (typeof entry !== 'object' || entry === null) return entry
  const flipped: Style = { ...entry }
  if ('translateX' in flipped) flipped.translateX = negate(flipped.translateX)
  const { translate } = flipped
  if (Array.isArray(translate)) flipped.translate = [negate(translate[0]), ...translate.slice(1)]
  return 'translateX' in flipped || Array.isArray(translate) ? flipped : entry
}

/** `transform`, a list of functions or a string, for the other side: only the horizontal translation changes. */
function flipTransform(value: unknown): unknown {
  if (typeof value === 'string') return flipTranslate(value)
  if (!Array.isArray(value)) return value
  const entries = value.map(flipTransformEntry)
  return entries.every((entry, index) => entry === value[index]) ? value : entries
}

/** A `{ width, height }` offset for the other side: the width takes the other sign. */
function flipOffset(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || !('width' in value)) return value
  return { ...value, width: negate(value.width) }
}

/** `boxShadow`, text or a list of `{ offsetX, ... }`, for the other side: each horizontal offset takes the other sign. */
function flipBoxShadow(value: unknown): unknown {
  if (typeof value === 'string') return flipShadow(value)
  if (!Array.isArray(value)) return value
  return value.map((shadow: unknown) =>
    typeof shadow === 'object' && shadow !== null && 'offsetX' in shadow
      ? { ...shadow, offsetX: negate(shadow.offsetX) }
      : shadow
  )
}

/** `left` and `right` swapped; any other alignment stays. */
function flipAlign(value: unknown): unknown {
  if (value === 'left') return 'right'
  return value === 'right' ? 'left' : value
}

/** The flip of each key the platform does not mirror (`textAlign`: of a `TextInput` only), with the switch that turns it on. */
const FLIPS = new Map<string, readonly [keyof RtlOptions, (value: unknown) => unknown]>([
  ['transform', ['translateX', flipTransform]],
  ['shadowOffset', ['boxShadow', flipOffset]],
  ['boxShadow', ['boxShadow', flipBoxShadow]],
  ['textShadowOffset', ['textShadow', flipOffset]],
  ['textAlign', ['textAlign', flipAlign]],
])

/** Whether `item`, one of a `transform` list, has a marked value as a value of a key or in its `translate`. */
function holdsDirected(item: unknown): boolean {
  if (typeof item !== 'object' || item === null) return false
  for (const key in item) {
    const value = (item as Style)[key]
    if (isDirected(value)) return true
    if (key === 'translate' && Array.isArray(value) && value.some(isDirected)) return true
  }
  return false
}

/**
 * A copy of `item` with each marked value replaced; a key with no side is left out, and undefined comes
 * back when no key is left. A side left out in `translate`, which is read by place, is 0.
 */
function readItem(item: Style, direction: NativeDirectionName): Style | undefined {
  const made: Style = {}
  for (const [key, value] of Object.entries(item)) {
    let next = value
    if (isDirected(value)) next = readSide(value, direction)
    else if (key === 'translate' && Array.isArray(value))
      next = value.map((part) => (isDirected(part) ? (readSide(part, direction) ?? 0) : part))
    if (next !== undefined) made[key] = next
  }
  return Object.keys(made).length > 0 ? made : undefined
}

/**
 * `transform` with the marked values in the items of its list replaced, without the items left with no key,
 * which the platform rejects; undefined when no item is left. The same value when the list holds none.
 */
function readTransform(value: unknown, direction: NativeDirectionName): unknown {
  if (!Array.isArray(value) || !value.some(holdsDirected)) return value
  const items = value.flatMap((item) => {
    if (!holdsDirected(item)) return [item]
    const made = readItem(item as Style, direction)
    return made === undefined ? [] : [made]
  })
  return items.length > 0 ? items : undefined
}

/** `value`, the key or the keys that transition, with each that names a side as the key `style` is given it under. */
function turnTransition(value: unknown, style: Style, switches: NativeSwitches): unknown {
  const turn = (name: unknown) =>
    typeof name === 'string' ? turnKey(name, isDirected(style[name]), switches) : name
  if (!Array.isArray(value)) return turn(value)
  const names = value.map(turn)
  return names.every((name, index) => name === value[index]) ? value : names
}

/** What `transformNativeStyle` makes a style for. */
interface Target {
  readonly direction: NativeDirectionName
  readonly switches: NativeSwitches | undefined
  readonly isAlignMirrored: boolean
  readonly isSidesOnly: boolean
}

/** The value of `key` for `target`; undefined for a side of `dir()` that is left out. */
function readValue(key: string, value: unknown, style: Style, target: Target): unknown {
  const { direction, switches, isAlignMirrored, isSidesOnly } = target
  const isMirrored = isAlignMirrored && direction === 'rtl' && key === 'textAlign'
  if (isDirected(value)) {
    const side = readSide(value, direction)
    const placed = isMirrored ? flipAlign(side) : side
    return key === 'transform' ? readTransform(placed, direction) : placed
  }
  if (key === 'transitionProperty' && direction === 'rtl' && switches !== undefined)
    return turnTransition(value, style, switches)
  // A flip leaves a marked value as it is, so those of a transform list are replaced after it.
  const flipped = isMirrored || isSidesOnly ? value : flipValue(key, value, direction, switches)
  return key === 'transform' ? readTransform(flipped, direction) : flipped
}

/** The entries of `style` before `end`, in a new object. */
function copyBefore(style: Style, end: string): Style {
  const copy: Style = {}
  for (const key of Object.keys(style)) {
    if (key === end) break
    copy[key] = style[key]
  }
  return copy
}

/**
 * `style` for `direction`: a `dir()` value is replaced by its side of the direction (a side that
 * is left out removes the key), a `keep()` value by the value it holds, and, with `switches`, under `rtl` a key
 * that names a side becomes the start or the end that is on the other one, and the values the platform does not
 * mirror are flipped. What `dir()` or `keep()` gave is never flipped, and its key becomes the one that is on
 * the side it names. The values in the items of a `transform` list are resolved in the same way. Every other
 * key stays, of two that come to one key the later wins, and the same object comes back when nothing changed.
 *
 * With `isAlignMirrored` a plain `textAlign` stays as it is, and a side that `dir()` or `keep()` gave is swapped,
 * so that it ends where it is written. With `isSidesOnly` only the keys that name a side are mirrored, and no value is flipped.
 */
export function transformNativeStyle<S extends object>(
  given: S,
  direction: NativeDirectionName,
  switches?: NativeSwitches,
  isAlignMirrored = false,
  isSidesOnly = false
): S {
  const style = given as Style
  const target = { direction, switches, isAlignMirrored, isSidesOnly }
  let made: Style | undefined
  for (const key of Object.keys(style)) {
    const value = style[key]
    const next = readValue(key, value, style, target)
    const isTurned = direction === 'rtl' && switches !== undefined
    const name = isTurned ? turnKey(key, isDirected(value), switches) : key
    if (made === undefined) {
      if (next === value && name === key) continue
      made = copyBefore(style, key)
    }
    if (next === undefined && value !== undefined) continue
    // Written again at the end, so that the later of two keys is the one that is last.
    delete made[name]
    made[name] = next
  }
  return (made ?? given) as S
}

/** What a `dir()` value gives for `direction`, or what a `keep()` value holds; `undefined` for a side left out. */
function readSide(value: Directed, direction: NativeDirectionName): unknown {
  return value.mark === 'keep' ? value.values.value : value.values[direction]
}

/** `value` of `key` flipped under `rtl` when its kind is switched on, else `value` itself. */
function flipValue(
  key: string,
  value: unknown,
  direction: NativeDirectionName,
  switches: NativeSwitches | undefined
): unknown {
  const flip = direction === 'rtl' ? FLIPS.get(key) : undefined
  return flip !== undefined && switches?.[flip[0]] ? flip[1](value) : value
}
