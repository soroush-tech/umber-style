import {
  type CachePlugin,
  markValue,
  type MarkedValue,
  type PluginDeclaration,
  type SharedStyleValue,
} from '@umber-style/core'
import { transformNativeStyle, type NativeContext } from './nativeFlips'

/** The condition of a declaration as it is written, for left to right: under `:where()`, which adds no specificity. */
export const LTR = ':where(:dir(ltr))'
/** The condition of a declaration flipped, for right to left: under `:where()`, which adds no specificity. */
export const RTL = ':where(:dir(rtl))'
/** What a browser must match for the rules that the conditions write: `:dir()` itself, for the fallback to ask about. */
export const SUPPORTS_DIR = ':dir(ltr)'

/**
 * What writes a marked value of this package when no configured plugin reads it: on the web with
 * `declaration`, on React Native with `native`, which the binding calls with the direction.
 */
export interface DirectionHandler extends CachePlugin {
  /** The style with each `dir()` and `keep()` value in it resolved for the direction, and nothing else changed. */
  native<S extends object>(style: S, context: NativeContext): S
}

/** The value of a property for each direction: either side may be left out. */
export interface DirValues<T> {
  /** The value for left to right, written under `:dir(ltr)`, and for a browser without `:dir()`. */
  ltr?: T
  /** The value for right to left, written under `:dir(rtl)`. */
  rtl?: T
}

/** A live value of `useStyleValue` (of either platform) or of a derived value: what has `get()`. */
type LiveSide = SharedStyleValue | { get(): string }

/**
 * What one side of `dir()` takes where the two sides are of different kinds (a live value on one, say),
 * and what `keep()` takes as one value.
 */
export type Side = string | number | LiveSide

/** The declarations of a `dir()` value: each side it has, under its own condition, as it was given. */
export function toSides(property: string, value: MarkedValue<string>): PluginDeclaration[] {
  const { ltr, rtl } = value.values
  const sides: PluginDeclaration[] = []
  if (ltr !== undefined) sides.push([property, ltr, LTR])
  if (rtl !== undefined) sides.push([property, rtl, RTL])
  return sides
}

/** What writes a `dir()` value when no plugin reads it: each side under its `:dir()`, or one plain declaration when both sides are the same. */
const DIR_HANDLER: DirectionHandler = {
  name: 'rtl-dir',
  conditions: [LTR, RTL],
  fallback: `@supports not selector(${SUPPORTS_DIR})`,
  // It is asked for a `dir()` value alone: the core gives a handler the marked value it belongs to.
  declaration(property, value) {
    const sides = value as MarkedValue<string>
    const { ltr, rtl } = sides.values
    return ltr !== undefined && ltr === rtl ? [property, ltr] : toSides(property, sides)
  },
  native: (style, { dir, isAlignMirrored }) =>
    transformNativeStyle(style, dir, undefined, isAlignMirrored),
}

/**
 * A value of a property for each direction (`marginTop: dir({ ltr: 2, rtl: 4 })`): each side is written as
 * it is given under its `:dir()`, and never flipped; a side that is left out writes nothing for that
 * direction. It is the same with the plugin `rtl()` and without it; with no plugin, sides that are equal
 * are written as one plain declaration. Typed as the values it is given, so it goes wherever they go.
 *
 * A side may be a live value (`useStyleValue`): the result is then typed as either side, so it goes where
 * both go.
 */
export function dir<T extends string | number>(values: DirValues<T>): T
export function dir<L extends Side = never, R extends Side = never>(values: {
  ltr?: L
  rtl?: R
}): NoInfer<L | R>
export function dir(values: DirValues<unknown>): unknown {
  // A live value is held as it is: the core writes its reference, and React Native gives it to the element.
  const given: Record<string, unknown> = {}
  if (values.ltr !== undefined) given.ltr = values.ltr
  if (values.rtl !== undefined) given.rtl = values.rtl
  return markValue('dir', given as Record<string, string | number>, DIR_HANDLER)
}
