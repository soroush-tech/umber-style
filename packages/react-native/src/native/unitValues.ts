import type { SharedEm } from '@umber-style/core'
import { readConfigurationUse } from '@umber-style/core/internal'
import { assertFinite, readRemBase, tidy } from './calc'

/** Two numbers or more: what makes a helper give an array, typed as a tuple of the same length. */
type Several = [number, number, ...number[]]

/** What `rem()` has done in the program: the base of its first call, and whether the late-base warning was given. */
interface RemUse {
  remBase?: number
  isRemBaseWarned?: boolean
}

/**
 * In development, warns once when `configure` sets a `remBase` other than the one the first `rem()` call
 * used: the lengths that call wrote are in the old base. A theme module that runs before `configure` does
 * it. `remBase` is the base `configure` sets (16 when it gives none).
 */
export function warnAboutLateRemBase(remBase: number): void {
  const use = readConfigurationUse() as RemUse
  if (use.remBase === undefined || use.remBase === remBase || use.isRemBaseWarned) return
  if (typeof process === 'undefined' || process.env.NODE_ENV === 'production') return
  use.isRemBaseWarned = true
  console.warn(
    `@umber-style/react-native: rem() ran with ${use.remBase} before configure set remBase ${remBase}; configure before your theme loads`
  )
}

/** `values` as `convert` writes each, after the check that each is a finite number: one value alone, several as an array. */
function write<R>(name: string, values: readonly number[], convert: (value: number) => R): R | R[] {
  const numbers = values.map((value) => {
    assertFinite(name, 'a value', value)
    return convert(value)
  })
  return numbers.length === 1 ? numbers[0] : numbers
}

/** `value` in density-independent pixels: `px(4)` is 4; several values are an array in order. The web helper of the same name gives `'4px'`. */
export function px(value: number): number
export function px<V extends Several>(...values: V): { [I in keyof V]: number }
export function px(...values: number[]): number | number[]
export function px(...values: number[]): unknown {
  return write('px', values, (value) => value)
}

/**
 * `value` as a length in `rem`: its number times the `remBase` of `configure`, else 16, so `rem(14)` is
 * 224; several values are an array in order. The web helper of the same name gives `'14rem'`; a shared
 * style takes either. The base of the first call is kept, so that `configure` can say it came too late.
 */
export function rem(value: number): number
export function rem<V extends Several>(...values: V): { [I in keyof V]: number }
export function rem(...values: number[]): number | number[]
export function rem(...values: number[]): unknown {
  const base = readRemBase()
  const use = readConfigurationUse() as RemUse
  use.remBase ??= base
  return write('rem', values, (value) => tidy(value * base))
}

/** `value` as a length in `em`: `em(-0.05)` is `'-0.05em'`, the same text as on the web, because no font size is known here, a styled component reads it when it renders; several values are an array in order. */
export function em(value: number): SharedEm
export function em<V extends Several>(...values: V): { [I in keyof V]: SharedEm }
export function em(...values: number[]): SharedEm | SharedEm[]
export function em(...values: number[]): unknown {
  return write('em', values, (value) => `${value}em`)
}

/** `value` as a duration in milliseconds: `ms(200)` is 200, the unit the animations of this binding read; several values are an array in order. The web helper of the same name gives `'200ms'`. */
export function ms(value: number): number
export function ms<V extends Several>(...values: V): { [I in keyof V]: number }
export function ms(...values: number[]): number | number[]
export function ms(...values: number[]): unknown {
  return write('ms', values, (value) => value)
}

/** `value` as a duration in seconds, written in milliseconds as `ms()` is: `s(0.2)` is 200; several values are an array in order. The web helper of the same name gives `'0.2s'`. */
export function s(value: number): number
export function s<V extends Several>(...values: V): { [I in keyof V]: number }
export function s(...values: number[]): number | number[]
export function s(...values: number[]): unknown {
  return write('s', values, (value) => tidy(value * 1000))
}

/** `value` as an angle in degrees, the text that a rotation in a `transform` takes: `deg(45)` is `'45deg'`, as on the web; several values are an array in order. */
export function deg(value: number): `${number}deg`
export function deg<V extends Several>(...values: V): { [I in keyof V]: `${number}deg` }
export function deg(...values: number[]): `${number}deg` | `${number}deg`[]
export function deg(...values: number[]): unknown {
  return write('deg', values, (value) => `${value}deg`)
}

/** `value` as an angle in turns, written in degrees because React Native takes no turns: `turn(0.25)` is `'90deg'`; several values are an array in order. The web helper of the same name gives `'0.25turn'`. */
export function turn(value: number): `${number}deg`
export function turn<V extends Several>(...values: V): { [I in keyof V]: `${number}deg` }
export function turn(...values: number[]): `${number}deg` | `${number}deg`[]
export function turn(...values: number[]): unknown {
  return write('turn', values, (value) => `${tidy(value * 360)}deg`)
}
