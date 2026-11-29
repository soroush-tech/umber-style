// The pure part of the sibling pin of scripts/prerelease-versions.mjs (#106): a prerelease depends on
// exactly the prereleases of its siblings it was published with. A manifest in, the names pinned out:
// the script reads and writes the files.

// The fields a consumer's install reads; devDependencies never reach it.
const PUBLISHED_FIELDS = ['dependencies', 'peerDependencies', 'optionalDependencies']
const WORKSPACE = 'workspace:'
// What `pnpm publish` writes as the exact version of the sibling.
const EXACT = 'workspace:*'

/**
 * Turns every `workspace:` range of the published dependency fields of `pkg` (`workspace:^`,
 * `workspace:~`) into `workspace:*`, in place, and returns the names it changed, each once. A
 * registry range, a `workspace:*` and every devDependency are left as they are.
 */
export function pinWorkspaceSiblings(pkg) {
  const pinned = PUBLISHED_FIELDS.flatMap((field) =>
    Object.entries(pkg[field] ?? {})
      .filter(([, range]) => range.startsWith(WORKSPACE) && range !== EXACT)
      .map(([name]) => {
        pkg[field][name] = EXACT
        return name
      })
  )
  return [...new Set(pinned)]
}
