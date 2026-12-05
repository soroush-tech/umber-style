# previous-patch.mjs

## What it does

The pure part of the previous-patch step of `smoke-packed.mjs`: `pickPreviousPatch(version, published)`
gives the highest stable version of the same minor with a lower patch, among the versions npm lists, or
`undefined`. It has no file, network or process access, so `previous-patch.test.mjs` tests it at 100%
(`pnpm test:scripts`).

## Why it exists

Until 0.11.2 the siblings depended on each other with caret ranges, and on 0.x `^0.9.2` holds the minor: a
fresh install of an older patch of a binding took the newest core of its minor (#116). From 0.11.3 they
are pinned exactly, and an app or a library can still hold two copies. The step installs that older
patch next to the newly packed core. This function says which one it is, and that there is none on a new
minor (`x.y.0`), where the internal entry of the core may change, so the step is skipped.

## The logic

```mermaid
flowchart TD
  v["version, the versions on npm"] --> base["drop a prerelease suffix of version"]
  base --> keep["keep stable x.y.z of the same major and minor with z below the patch"]
  keep --> any{"any left?"}
  any -->|no| none["undefined: the step is skipped"]
  any -->|yes| top["the highest patch, compared as a number"]
```

## Decisions

- Prereleases of the registry are never a previous patch: a prerelease is not what an install hands
  out. A prerelease `version` counts as its patch (`0.11.1-alpha.0` is `0.11.1`), so an alpha of a patch
  is checked against the patch before it.
- The patch below is not required: when `x.y.(z-1)` was never published (or deprecated and removed), the
  next lower one is taken.
