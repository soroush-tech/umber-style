import type {
  SharedDeg,
  SharedEm,
  SharedMs,
  SharedPx,
  SharedRem,
  SharedS,
  SharedTurn,
} from './sharedStyle'

/** The unit a helper writes: its text after the number. */
type Unit = 'px' | 'rem' | 'ms' | 'em' | 's' | 'deg' | 'turn'

/** Two numbers or more: what makes a helper give an array, typed as a tuple of the same length. */
type Several = [number, number, ...number[]]

/** `values` each written in `unit`: the text of one value, or an array of them in order for several (an empty call is an empty array). */
function writeUnit(unit: Unit, values: readonly number[]): string | string[] {
  const texts = values.map((value) => {
    if (typeof value !== 'number') {
      throw new TypeError(`${unit}(): a value must be a number, got ${typeof value}`)
    }
    if (!Number.isFinite(value)) {
      throw new RangeError(`${unit}(): a value must be finite, got ${value}`)
    }
    return `${value}${unit}`
  })
  return texts.length === 1 ? texts[0] : texts
}

/**
 * `value` as a length in `px`: `px(4)` is `'4px'`; several values are an array in order, `px(0, 4)` is
 * `['0px', '4px']`. It is the helper of the web; the React Native binding has one of the same name that
 * gives the numbers.
 */
export function px(value: number): SharedPx
export function px<V extends Several>(...values: V): { [I in keyof V]: SharedPx }
export function px(...values: number[]): SharedPx | SharedPx[]
export function px(...values: number[]): unknown {
  return writeUnit('px', values)
}

/**
 * `value` as a length in `rem`: `rem(1.5)` is `'1.5rem'`; several values are an array in order. It is the
 * helper of the web; the React Native binding has one of the same name that gives the number of pixels.
 */
export function rem(value: number): SharedRem
export function rem<V extends Several>(...values: V): { [I in keyof V]: SharedRem }
export function rem(...values: number[]): SharedRem | SharedRem[]
export function rem(...values: number[]): unknown {
  return writeUnit('rem', values)
}

/**
 * `value` as a length in `em`: `em(-0.05)` is `'-0.05em'`, on React Native too; several values are an array
 * in order.
 */
export function em(value: number): SharedEm
export function em<V extends Several>(...values: V): { [I in keyof V]: SharedEm }
export function em(...values: number[]): SharedEm | SharedEm[]
export function em(...values: number[]): unknown {
  return writeUnit('em', values)
}

/**
 * `value` as a duration in milliseconds: `ms(200)` is `'200ms'`; several values are an array in order. It
 * is the helper of the web; the React Native binding has one of the same name that gives the numbers.
 */
export function ms(value: number): SharedMs
export function ms<V extends Several>(...values: V): { [I in keyof V]: SharedMs }
export function ms(...values: number[]): SharedMs | SharedMs[]
export function ms(...values: number[]): unknown {
  return writeUnit('ms', values)
}

/**
 * `value` as a duration in seconds: `s(0.2)` is `'0.2s'`; several values are an array in order. It is the
 * helper of the web; the React Native binding has one of the same name that gives the milliseconds.
 */
export function s(value: number): SharedS
export function s<V extends Several>(...values: V): { [I in keyof V]: SharedS }
export function s(...values: number[]): SharedS | SharedS[]
export function s(...values: number[]): unknown {
  return writeUnit('s', values)
}

/**
 * `value` as an angle in degrees: `deg(45)` is `'45deg'`, on React Native too; several values are an array
 * in order.
 */
export function deg(value: number): SharedDeg
export function deg<V extends Several>(...values: V): { [I in keyof V]: SharedDeg }
export function deg(...values: number[]): SharedDeg | SharedDeg[]
export function deg(...values: number[]): unknown {
  return writeUnit('deg', values)
}

/**
 * `value` as an angle in turns: `turn(0.25)` is `'0.25turn'`; several values are an array in order. It is
 * the helper of the web; the React Native binding has one of the same name that gives the angle in degrees.
 */
export function turn(value: number): SharedTurn
export function turn<V extends Several>(...values: V): { [I in keyof V]: SharedTurn }
export function turn(...values: number[]): SharedTurn | SharedTurn[]
export function turn(...values: number[]): unknown {
  return writeUnit('turn', values)
}
