import { markValue, type MarkedValue } from '@umber-style/core'
import { type DirectionHandler } from './dir'
import { transformNativeStyle } from './nativeFlips'

/** What writes a `keep()` value, with the plugin `rtl()` or without: one plain declaration, as it was given. */
const KEEP_HANDLER: DirectionHandler = {
  name: 'rtl-keep',
  // It is asked for a `keep()` value alone: the core gives a handler the marked value it belongs to.
  declaration: (property, value) => [property, (value as MarkedValue<string>).values.value],
  native: (style, { dir }) => transformNativeStyle(style, dir),
}

/**
 * A value that is never flipped (`left: keep(0)`): one plain declaration, written as it is given in both
 * directions, with the plugin `rtl()` and without it. Typed as the value it is given, so it goes wherever
 * that goes.
 */
export function keep<T extends string | number>(value: T): T {
  return markValue('keep', { value }, KEEP_HANDLER) as unknown as T
}
