import { readSharedState } from '../state'
import type { StyleObject } from './mergeStyles'
import type { CachePlugin } from './plugins'

/** The mark of a value that `markValue` made, on the prototype that every such value shares. */
const MARK = Symbol.for('umber-style.marked-value')

/** The key that a composing value holds what it is under: its mark and values as text. */
const COMPOSED = Symbol.for('umber-style.composed-value')

/** The prototype of a marked value: it is no plain object, so no part of the engine reads it as a nested style. */
const MARKED = Object.freeze({ [MARK]: true })

/**
 * Whether a composing value was ever made, by any copy of the core: until then no style is searched for
 * one.
 */
export const composing = readSharedState('core.composing@1', () => ({ isUsed: false }))

/**
 * How a marked value joins with the other styles of an element (`markValue`). What both functions do must
 * follow from the mark and the values of the marked value alone: classes are remembered and named by those.
 */
export interface ValueComposition {
  /**
   * Given what the classes under the one that is being made compile to, merged (`{}` with none), the
   * style that is brought in front of the styles that hold the value. It does not change what it is given.
   */
  readonly carry?: (earlier: StyleObject) => StyleObject
  /**
   * Given the merged style that holds the value, the style that is compiled in its place. It does not
   * change what it is given: the merged style is what the cache registers.
   */
  readonly finish?: (merged: StyleObject) => StyleObject
}

/**
 * A value of a style that only the plugins of a cache read: a name of its kind (`mark`) and one value for
 * each of its variants, by name. A plugin is given it with each value as the text of a declaration
 * (`MarkedValue<string>`); with no plugin that reads it, its `handler` is asked, and with none nothing is
 * written for its property.
 */
export interface MarkedValue<V = string | number> extends ValueComposition {
  /** What kind of value it is: the plugin that reads it knows it by this name. */
  readonly mark: string
  /** The value of each variant, by its name. */
  readonly values: Readonly<Record<string, V>>
  /** What writes the value when no configured plugin reads its mark: it is asked in place of the plugins that did not read it. */
  readonly handler?: CachePlugin & {
    /**
     * The handler has to run in the browser's cache: it does something there beyond the text it
     * returns. The core only carries it: a build reads it and leaves the value to the browser.
     */
    readonly hasBrowserEffect?: boolean
    /**
     * What the server build of a framework binding renders so that the effect starts in a browser that
     * runs no code of this value: a component of that framework. The core only carries it.
     */
    readonly browserEffect?: unknown
  }
}

/**
 * A marked value: `values` under the name `mark`, which the core carries through to the plugins of the
 * cache, each value written as the text of a declaration of its property (a number gets its unit).
 * With a `handler`, a value that no configured plugin reads is given to it, as a plugin would be. With a
 * `composition` the value composes: it brings something from the styles under its class (`carry`) and
 * says what is compiled for the merged style (`finish`).
 */
export function markValue(
  mark: string,
  values: Readonly<Record<string, string | number>>,
  handler?: MarkedValue['handler'],
  composition?: ValueComposition
): MarkedValue {
  const own = handler === undefined ? { mark, values } : { mark, values, handler }
  const value = Object.assign(Object.create(MARKED) as object, own)
  const { carry, finish } = composition ?? {}
  if (carry === undefined && finish === undefined) return value
  composing.isUsed = true
  return Object.assign(value, { carry, finish, [COMPOSED]: JSON.stringify([mark, values]) })
}

/** Whether `value` was made by `markValue`. */
export function isMarkedValue(value: unknown): value is MarkedValue {
  return typeof value === 'object' && value !== null && MARK in value
}

/** The mark and values of a composing value as text; undefined for anything else. */
export function readComposedKey(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  return (value as { [COMPOSED]?: string })[COMPOSED]
}
