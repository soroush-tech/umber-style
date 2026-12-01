import type { RtlOptions } from './switches'
import { flipTranslate } from './translate'

/** The direction a style is made for. */
export type NativeDirectionName = 'ltr' | 'rtl'

type Style = Record<string, unknown>

/** The switches of the flips that the platform does not do: all of them given, as `readSwitches` makes them. */
export type NativeSwitches = Required<RtlOptions>

/** Whether `value` is the marked value of `dir()`: a mark `dir` and the values of its sides. */
function isDirValue(
  value: unknown
): value is { values: Partial<Record<NativeDirectionName, unknown>> } {
  if (typeof value !== 'object' || value === null) return false
  const { mark, values } = value as { mark?: unknown; values?: unknown }
  return mark === 'dir' && typeof values === 'object' && values !== null
}

/** The number or length `value` with the other sign; anything that is not a number or starts with one stays. */
function negate(value: unknown): unknown {
  if (typeof value === 'number') return 0 - value
  if (typeof value !== 'string' || Number.isNaN(Number.parseFloat(value))) return value
  return value.startsWith('-') ? value.slice(1) : `-${value}`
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
 * removes the key), and under `rtl` the keys the platform does not mirror are flipped (never a key that
 * `dir()` gave). Every other key stays, and the same object comes back when nothing changed.
 */
export function transformNativeStyle<S extends object>(
  given: S,
  direction: NativeDirectionName,
  switches: NativeSwitches
): S {
  const style = given as Style
  let result: Style | undefined
  for (const key of Object.keys(style)) {
    const value = style[key]
    if (isDirValue(value)) {
      result ??= { ...style }
      const side = value.values[direction]
      if (side === undefined) delete result[key]
      else result[key] = side
      continue
    }
    const flip = direction === 'rtl' ? FLIPS.get(key) : undefined
    if (flip === undefined || !switches[flip[0]]) continue
    const flipped = flip[1](value)
    if (flipped === value) continue
    result ??= { ...style }
    result[key] = flipped
  }
  return (result ?? given) as S
}
