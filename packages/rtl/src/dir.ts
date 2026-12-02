import { markValue } from '@umber-style/core'

/** The value of a property for each direction: either side may be left out. */
export interface DirValues<T> {
  /** The value for left to right, written under `:dir(ltr)`, and for a browser without `:dir()`. */
  ltr?: T
  /** The value for right to left, written under `:dir(rtl)`. */
  rtl?: T
}

/**
 * A value of a property for each direction (`marginTop: dir({ ltr: 2, rtl: 4 })`): with the plugin
 * `rtl()`, each side is written as it is given under its `:dir()`, and never flipped; a side that is left
 * out writes nothing for that direction. With no plugin that reads it, nothing is written, and in
 * development the engine reports it with `console.error`. Typed as the values it is given, so it goes
 * wherever they go.
 */
export function dir<T extends string | number>(values: DirValues<T>): T {
  const given: Record<string, T> = {}
  if (values.ltr !== undefined) given.ltr = values.ltr
  if (values.rtl !== undefined) given.rtl = values.rtl
  return markValue('dir', given) as unknown as T
}
