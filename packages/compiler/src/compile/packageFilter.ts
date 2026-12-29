import { createFilter } from 'vite'

/** The name of the package that the file `id` is in: that of the innermost `node_modules`. */
const PACKAGE = /^.*\/node_modules\/((?:@[^/]+\/)?[^/]+)\//

/**
 * Whether a file is one of the installed packages `packages`: names, or patterns such as `@scope/*`, read as
 * `ssr.noExternal` of Vite reads them. No file is, when none is given.
 */
export function createPackageFilter(packages: readonly string[] = []): (id: string) => boolean {
  // With no pattern at all, the filter of Vite takes everything.
  if (packages.length === 0) return () => false
  const isListed = createFilter(packages, undefined, { resolve: false })
  return (id) => {
    const [, name] = PACKAGE.exec(id) ?? []
    return name !== undefined && isListed(name)
  }
}
