import type { CachePlugin } from './plugins'

/** The mark of a value that `markValue` made, on the prototype that every such value shares. */
const MARK = Symbol.for('umber-style.marked-value')

/** The prototype of a marked value: it is no plain object, so no part of the engine reads it as a nested style. */
const MARKED = Object.freeze({ [MARK]: true })

/**
 * A value of a style that only the plugins of a cache read: a name of its kind (`mark`) and one value for
 * each of its variants, by name. A plugin is given it with each value as the text of a declaration
 * (`MarkedValue<string>`); with no plugin that reads it, its `handler` is asked, and with none nothing is
 * written for its property.
 */
export interface MarkedValue<V = string | number> {
  /** What kind of value it is: the plugin that reads it knows it by this name. */
  readonly mark: string
  /** The value of each variant, by its name. */
  readonly values: Readonly<Record<string, V>>
  /** What writes the value when no configured plugin reads its mark: it is asked in place of the plugins that did not read it. */
  readonly handler?: CachePlugin
}

/**
 * A marked value: `values` under the name `mark`, which the core carries through to the plugins of the
 * cache, each value written as the text of a declaration of its property (a number gets its unit).
 * With a `handler`, a value that no configured plugin reads is given to it, as a plugin would be.
 */
export function markValue(
  mark: string,
  values: Readonly<Record<string, string | number>>,
  handler?: CachePlugin
): MarkedValue {
  const own = handler === undefined ? { mark, values } : { mark, values, handler }
  return Object.assign(Object.create(MARKED) as object, own)
}

/** Whether `value` was made by `markValue`. */
export function isMarkedValue(value: unknown): value is MarkedValue {
  return typeof value === 'object' && value !== null && MARK in value
}
