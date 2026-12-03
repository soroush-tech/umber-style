# release-notes-check.mjs

## What it does

The pure part of `check-release-notes.mjs`: `findChangedPackageDirs(files)` gives the folders of
`packages/` that a list of changed files touches, leaving out a change to `packages/<dir>/README.md`
alone.

## Why it exists

A package README is generated from `docs/` and the tests and is the page of the package on npm; editing
it is no reason to release, and without this exception a README change would stage its package and
fail guard 2 until the version was bumped. `release-notes-check.test.mjs` tests it at 100%.

## The logic

```mermaid
flowchart TD
  files["changed files"] --> readme{"packages/dir/README.md?"}
  readme -->|yes| skip["not a change of the package"]
  readme -->|no| inside{"under packages/dir/?"}
  inside -->|yes| add["add dir"]
  inside -->|no| skip
```

## Decisions

- Only the README at the root of the package is exempt: a `README.md` in a folder of `src/` is part of the
  source layout and counts.
- The README of a package that is staged with other changes does not stop the package from being checked.

## Limits

- It looks at paths, not at content: a README that is the only change is exempt however much it says.
