// The pure part of scripts/check-release-notes.mjs: which package folders a list of changed files
// counts as a change of. Text in, set out: the CLI asks git for the files.

/** The README of a package: what npm shows. A change to it alone is not a release. */
const README = /^packages\/[^/]+\/README\.md$/

/** The folders of `packages/` that the changed `files` touch, apart from a change to a README alone. */
export function findChangedPackageDirs(files) {
  const dirs = new Set()
  for (const file of files) {
    if (README.test(file)) continue
    // Truthiness, not `!== undefined`: the capture group is `[^/]+`, so a match is always a
    // non-empty string and a miss is always undefined.
    const [, dir] = /^packages\/([^/]+)\//.exec(file) ?? []
    if (dir) dirs.add(dir)
  }
  return dirs
}
