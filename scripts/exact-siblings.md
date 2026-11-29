# exact-siblings.mjs

## What it does

The pure part of the sibling pin of `prerelease-versions.mjs`, with no file access of its own:
`pinWorkspaceSiblings(pkg)` turns every `workspace:` range of the published dependency fields of a parsed
`package.json` (`dependencies`, `peerDependencies`, `optionalDependencies`) into `workspace:*`, in place,
and returns the names it changed, each once.

## Why it exists

A sibling is declared `workspace:^`, which `pnpm publish` writes as `^<version>`. On a prerelease that
range is wider than it looks: `^0.9.1-alpha.0` also matches `0.9.1-rc.0`, because `rc` sorts after
`alpha`. `@umber-style/react@0.9.1-alpha.0` installed the core of `0.9.1-rc.0`, of another design, and a
design system's app showed 48 type errors that were first read as a defect of the registry
([#106](https://github.com/soroush-tech/umber-style/issues/106)). `workspace:*` is written as the exact
version, so a prerelease depends on exactly the prereleases it was published with. The script calls this
function for each package of an alpha or rc run and writes the result; a stable run never calls it.

## The logic

```mermaid
flowchart TD
  pkg["pinWorkspaceSiblings(pkg)"] --> fields["dependencies, peerDependencies, optionalDependencies (a missing field is empty)"]
  fields --> each{"range starts with workspace: and is not workspace:*?"}
  each -->|no| leave["left as it is: a registry range, workspace:*"]
  each -->|yes| pin["set to workspace:*, keep the name"]
  pin --> names["the names, each once (a sibling in two fields is named once)"]
  leave --> names
```

## The data

- `pkg` is the parsed `package.json` of one package; it is changed in place, as the script writes that
  same object back.
- `devDependencies` are not read: they never reach a consumer's install, and a sibling there is already
  `workspace:*` (`packages/packages.md`).

## Decisions

- `workspace:*` rather than writing the version: `pnpm publish` resolves it to the sibling's version at
  publish time, the version the run has just set, and `pnpm pack` does the same, so the tarball test
  checks what is published.
- Every `workspace:` form is pinned (`workspace:^`, `workspace:~`), not only `^`, since any range on a
  prerelease can take another channel.

## Limits

- It knows nothing of the registry or the channel: whether to call it is the script's decision.
- A `workspace:` range with a version or a path after the colon (`workspace:^1.2.0`, `workspace:../x`) is
  pinned the same way; the packages use neither.
