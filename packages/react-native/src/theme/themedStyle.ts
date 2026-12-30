import { readThemedSource } from '@umber-style/core/internal'

/** What a sheet made from a function of the theme has on React Native, for the handles read from it. */
interface HandleSheet {
  /** The sheet as registered for `theme`. */
  prepare(theme: unknown): { entries: Record<string, object> }
}

/** Whether `style`, or a list in it at any depth, holds a handle of a sheet made from a function of the theme. */
export function hasThemedEntry(style: unknown): boolean {
  if (Array.isArray(style)) return style.some(hasThemedEntry)
  return readThemedSource(style) !== undefined
}

/**
 * `style` with each handle in it (`sheet.card`) replaced by the entry of its sheet as registered for
 * `theme`; lists keep their shape. The entry keeps its parts, which the caller resolves (`styled/styleProp.ts`).
 */
export function replaceHandles(style: unknown, theme: unknown): unknown {
  if (Array.isArray(style)) return style.map((item) => replaceHandles(item, theme))
  const source = readThemedSource(style)
  if (!source) return style
  const { sheet, key } = source
  const entry = (sheet as HandleSheet).prepare(theme).entries[key]
  if (entry === undefined) throw new TypeError(`The sheet has no style named "${key}".`)
  return entry
}
