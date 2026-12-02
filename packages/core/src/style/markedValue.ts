/** The mark of a value that `markValue` made, on the prototype that every such value shares. */
const MARK = Symbol.for('umber-style.marked-value')

/** The prototype of a marked value: it is no plain object, so no part of the engine reads it as a nested style. */
const MARKED = Object.freeze({ [MARK]: true })

/**
 * A value of a style that only the plugins of a cache read: a name of its kind (`mark`) and one value for
 * each of its variants, by name. A plugin is given it with each value as the text of a declaration
 * (`MarkedValue<string>`); with no plugin that reads it, nothing is written for its property.
 */
export interface MarkedValue<V = string | number> {
  /** What kind of value it is: the plugin that reads it knows it by this name. */
  readonly mark: string
  /** The value of each variant, by its name. */
  readonly values: Readonly<Record<string, V>>
}

/**
 * A marked value: `values` under the name `mark`, which the core carries through to the plugins of the
 * cache, each value written as the text of a declaration of its property (a number gets its unit).
 */
export function markValue(
  mark: string,
  values: Readonly<Record<string, string | number>>
): MarkedValue {
  return Object.assign(Object.create(MARKED) as object, { mark, values })
}

/** Whether `value` was made by `markValue`. */
export function isMarkedValue(value: unknown): value is MarkedValue {
  return typeof value === 'object' && value !== null && MARK in value
}
