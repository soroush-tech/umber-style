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

/**
 * A theme value under a length key as a shared style function reads it: each step of the scale (an array's
 * items, an object's members) is `SharedLengthStep`; a step that is an object is not entered. A value that
 * is a step itself is mapped as one.
 */
export type SharedLength<V> = V extends readonly unknown[]
  ? { [I in keyof V]: SharedLengthStep<V[I]> }
  : V extends (...args: never[]) => unknown
    ? V
    : V extends object
      ? { [P in keyof V]: SharedLengthStep<V[P]> }
      : SharedLengthStep<V>

/** The top-level theme keys whose values are lengths by default: the ones of the web's `lengthKeys`. */
export type SharedLengthThemeKey = 'space' | 'sizes' | 'radii' | 'fontSizes' | 'borderWidths'

/**
 * The theme `T` as a shared style function gets it, and as React Native holds it: the scales under the
 * length keys `K` (default `space`, `sizes`, `radii`, `fontSizes`, `borderWidths`, the web's default
 * `lengthKeys`) have numbers for their steps, the rest is `T` itself. `K` is any key, so the default works
 * for every `T`; a key that `T` lacks maps nothing. On the web the values are still strings (or `var()`
 * references): the type is the one both platforms can write against, so arithmetic on a token compiles and
 * is `NaN` there.
 */
export type SharedTheme<T, K extends PropertyKey = SharedLengthThemeKey> = {
  [P in keyof T]: P extends K ? SharedLength<T[P]> : T[P]
}
