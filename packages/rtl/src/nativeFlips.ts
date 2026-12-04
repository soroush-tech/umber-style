import type { RtlOptions } from './switches'
import { flipTranslate } from './translate'

/** The direction a style is made for. */
export type NativeDirectionName = 'ltr' | 'rtl'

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

/** `left` and `right` swapped; any other alignment stays. */
function flipAlign(value: unknown): unknown {
  if (value === 'left') return 'right'
  return value === 'right' ? 'left' : value
}

/** The flip of each key the platform does not mirror, with the switch that turns it on. */
const FLIPS = new Map<string, readonly [keyof RtlOptions, (value: unknown) => unknown]>([
  ['transform', ['translateX', flipTransform]],
  ['shadowOffset', ['boxShadow', flipOffset]],
  ['textShadowOffset', ['textShadow', flipOffset]],
  ['textAlign', ['textAlign', flipAlign]],
])

/**
 * `style` for `direction`: a `dir()` value is replaced by its side of `direction` (a side that is left out
 * removes the key), a `keep()` value by the value it holds, and, with `switches`, under `rtl` the keys the
 * platform does not mirror are flipped (never a key that `dir()` or `keep()` gave). Every other key stays,
 * and the same object comes back when nothing changed.
 */
export function transformNativeStyle<S extends object>(
  given: S,
  direction: NativeDirectionName,
  switches?: NativeSwitches
): S {
  const style = given as Style
  let result: Style | undefined
  for (const key of Object.keys(style)) {
    const value = style[key]
    if (isDirected(value)) {
      result ??= { ...style }
      const side = readSide(value, direction)
      if (side === undefined) delete result[key]
      else result[key] = side
      continue
    }
    const flipped = flipValue(key, value, direction, switches)
    if (flipped === value) continue
    result ??= { ...style }
    result[key] = flipped
  }
  return (result ?? given) as S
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
