/**
 * Whether an import source is a package of UmberStyle: `umber-style`, one of its subpaths, or a
 * package of the `@umber-style` scope. The rules match only what is imported from such a source.
 */
export function isUmberSource(source: string): boolean {
  return (
    source === 'umber-style' ||
    source.startsWith('umber-style/') ||
    source.startsWith('@umber-style/')
  )
}
