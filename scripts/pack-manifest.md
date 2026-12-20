# pack-manifest.mjs

## What it does

The `prepack` (`strip`) and `postpack` (`restore`) of every publishable package, run from its folder.
`strip` keeps `package.json` as `package.json.orig` and writes it back without `devDependencies`
(`packed-manifest.mjs`); `pnpm pack` and `pnpm publish` then pack that manifest. `restore` renames the copy
back over it.

## Why it exists

A published manifest must name no private workspace package (#263), and neither `publishConfig` nor this
pnpm's packing can remove a field. Both modes can run twice: `strip` keeps the first copy, so a pack that
failed before `postpack` leaves the original in `package.json.orig` and the next `strip` does not overwrite it
with the stripped text; `restore` with no copy does nothing. `package.json.orig` is ignored by git and is not in
`files`, so it never reaches a tarball. `cd-packages.yml` needs nothing of its own: `pnpm publish` runs the
same lifecycle scripts. The script has no test of its own: it is four calls over `packed-manifest.mjs`, which
has the tests, and `pnpm smoke:packed` runs it for every package.

## The logic

```mermaid
flowchart TD
  mode{"mode"} -->|strip| copy{"package.json.orig exists?"}
  copy -->|no| keep["copy package.json to package.json.orig"]
  copy -->|yes| write
  keep --> write["write package.json from the copy, no devDependencies"]
  mode -->|restore| has{"package.json.orig exists?"}
  has -->|yes| back["rename it over package.json"]
  has -->|no| done["nothing to do"]
  mode -->|other| usage["usage, exit 1"]
```
