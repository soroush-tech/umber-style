/**
 * A theme value under a length key as a shared style function reads it: a string type that is a length
 * (`'8px'`, `'1rem'`, `'8'`) is `number`, a plain `string` may be one (`string | number`), any other
 * string (`'50%'`, `'auto'`) and a function stay, and objects and arrays are mapped member by member.
 */
export type SharedLength<V> = V extends `${number}px` | `${number}rem` | `${number}`
  ? number
  : V extends string
    ? string extends V
      ? string | number
      : V
    : V extends (...args: never[]) => unknown
      ? V
      : V extends object
        ? { [K in keyof V]: SharedLength<V[K]> }
        : V

/** The top-level theme keys whose values are lengths by default: the ones of the web's `lengthKeys`. */
type SharedLengthThemeKey = 'space' | 'sizes' | 'radii' | 'fontSizes' | 'borderWidths'

/**
 * The theme `T` as a shared style function gets it, and as React Native holds it: the values under the
 * default length keys (`space`, `sizes`, `radii`, `fontSizes`, `borderWidths`) are numbers where they were
 * length strings, the rest is `T` itself. On the web the values are still strings (or `var()` references):
 * the type is the one both platforms can write against, so arithmetic on a token compiles and is `NaN` there.
 */
export type SharedTheme<T> = {
  [K in keyof T]: K extends SharedLengthThemeKey ? SharedLength<T[K]> : T[K]
}
