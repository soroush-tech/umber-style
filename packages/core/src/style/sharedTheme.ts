import type {
  SharedDeg,
  SharedEm,
  SharedLengthNumber,
  SharedMs,
  SharedS,
  SharedTurn,
} from './sharedStyle'

/**
 * One step of a length scale as a shared style function reads it: a number, and a string that is a length
 * (a wide `string` included) is a `number` too. A literal string that is not a length (`'auto'`, `'50%'`),
 * a function and an object (a preset such as `sizes.md = { paddingTop: 2 }`) stay as they are.
 */
export type SharedLengthStep<V> = V extends string
  ? string extends V
    ? number
    : V extends `${number}px` | `${number}rem` | `${number}`
      ? number
      : V
  : V extends number
    ? number
    : V

/** A function or a constructor (a class, a component): a value that the passes below never map into. */
type Invocable = ((...args: never[]) => unknown) | (abstract new (...args: never[]) => unknown)

/**
 * A theme value under a length key as a shared style function reads it: each step of the scale (an array's
 * items, an object's members) is `SharedLengthStep`; a step that is an object is not entered. A value that
 * is a step itself is mapped as one.
 */
export type SharedLength<V> = V extends readonly unknown[]
  ? { [I in keyof V]: SharedLengthStep<V[I]> }
  : V extends Invocable
    ? V
    : V extends string
      ? SharedLengthStep<V>
      : V extends object
        ? { [P in keyof V]: SharedLengthStep<V[P]> }
        : SharedLengthStep<V>

/** The top-level theme keys whose values are lengths by default: the ones of the web's `lengthKeys`. */
export type SharedLengthThemeKey = 'space' | 'sizes' | 'radii' | 'fontSizes' | 'borderWidths'

/**
 * A theme value as a shared style function reads it by what the value says, wherever it is: what `px()`,
 * `rem()` and `ms()` give (or a literal `'<number>px'` or `'<number>rem'`, which React Native converts
 * too) is a `number`, in an array or an object at any depth; what `em()` gives, or a literal or template
 * `'<number>em'`, is a `SharedEm`, as React Native reads that text too; the rest is as it is: any other
 * string, a function and a constructor (a class) are not entered.
 */
export type SharedUnitValue<V> = V extends SharedMs | SharedS
  ? number
  : V extends SharedTurn | SharedDeg
    ? SharedDeg
    : V extends `${number}px` | `${number}rem`
      ? SharedLengthNumber
      : V extends `${number}em`
        ? SharedEm
        : V extends string
          ? V
          : V extends readonly unknown[]
            ? { [I in keyof V]: SharedUnitValue<V[I]> }
            : V extends Invocable
              ? V
              : V extends object
                ? { [P in keyof V]: SharedUnitValue<V[P]> }
                : V

/**
 * The theme `T` as a shared style function gets it, and as React Native holds it. A value that `px()`,
 * `rem()` or `ms()` wrote is a number wherever it is (`SharedUnitValue`), whatever its key. The scales
 * under the length keys `K` (default `space`, `sizes`, `radii`, `fontSizes`, `borderWidths`, the web's
 * default `lengthKeys`; that option is deprecated and removed in 1.0, and `K` stays, given explicitly) have
 * numbers for their steps too, as before, the
 * rest is `T` itself. `K` is any key, so the default works for every `T`; a key that `T` lacks maps
 * nothing. On the web the values are still strings (or `var()` references): the type is the one both
 * platforms can write against, so arithmetic on a token compiles and is `NaN` there.
 */
export type SharedTheme<T, K extends PropertyKey = SharedLengthThemeKey> = {
  [P in keyof T]: P extends K ? SharedLength<SharedUnitValue<T[P]>> : SharedUnitValue<T[P]>
}
