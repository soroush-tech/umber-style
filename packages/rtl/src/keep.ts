import { markValue, type MarkedValue } from '@umber-style/core'
import { type DirectionHandler, type Side } from './dir'
import { transformNativeStyle } from './nativeFlips'

/** What writes a `keep()` value, with the plugin `rtl()` or without: one plain declaration, as it was given. */
const KEEP_HANDLER: DirectionHandler = {
  name: 'rtl-keep',
  // It is asked for a `keep()` value alone: the core gives a handler the marked value it belongs to.
  declaration: (property, value) => [property, (value as MarkedValue<string>).values.value],
  native: (style, { dir, isAlignMirrored }) =>
    transformNativeStyle(style, dir, undefined, isAlignMirrored),
}

/**
 * A React Native transform list, typed by its shape and not by the platform (`@umber-style/rtl` imports no
 * framework): each item is one transform (`{ translateX: 8 }`, `{ rotate: '45deg' }`), whose value may be
 * a live one.
 */
export type KeepTransformList = readonly {
  readonly [transform: string]: Side | undefined
}[]

/**
 * A value that is never flipped (`left: keep(0)`): one plain declaration, written as it is given in both
 * directions, with the plugin `rtl()` and without it. Typed as the value it is given, so it goes wherever
 * that goes. A transform list (`keep([{ translateX: 8 }])`) is for the `native` part of a style, where
 * the platform's `transform` is a list: a web `transform` is text, so a style of the web rejects it.
 *
 * The value, or a value of an item of the list, may be a live value (`useStyleValue`, a derived value).
 */
export function keep<T extends Side>(value: T): T
export function keep<T extends KeepTransformList>(value: T): T
export function keep(value: Side | KeepTransformList): unknown {
  // A list is held as it is: only the native handler reads it, and the core writes no text for the `native` part.
  return markValue('keep', { value: value as string | number }, KEEP_HANDLER)
}
