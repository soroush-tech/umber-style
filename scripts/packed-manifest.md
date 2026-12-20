# packed-manifest.mjs

## What it does

Turns the text of a package's `package.json` into the text that is packed: the same manifest with no
`devDependencies`. It keeps the two-space layout and the final newline, and every other field in its place.

## Why it exists

Every publishable package has `@umber-style/eslint-config` as a `devDependency`, a private workspace
package that is not on npm. A consumer never installs `devDependencies`, so the packed manifest drops
all of them rather than only the private ones: one rule, and nothing in the tarball that is of no use
to a consumer (#263). pnpm 10.13 has no hook that edits the manifest while packing (`beforePacking` is
ignored), and `publishConfig` can replace fields but not remove one, so `pack-manifest.mjs` writes the
result around `pnpm pack`. The check that holds is in `smoke-packed.mjs`.

## The logic

```mermaid
flowchart LR
  text["package.json text"] --> parse["JSON.parse"]
  parse --> drop["leave out devDependencies"]
  drop --> write["JSON.stringify, 2 spaces, final newline"]
```
