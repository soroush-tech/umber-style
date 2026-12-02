# cacheTypes.ts

## What it does

Declares the types of the cache API: `Cache` and the options and results of its members (`CacheOptions`,
`StyleOptions`, `ClassOptions`, `ClassValue`, `HeldClass`, `Sheet`, `GlobalRules`, `GlobalInsertOptions`,
`PageExtractOptions`, `PageParts`, `PagePart`, `ClassLayer`, `RuleLayer`). It holds no value and no code.

## Why it exists

These types are one knot: `Cache.createEntry` returns a `SheetEntry`, whose source names the `Cache` that
made it. The folders below `cache/` (`theme/`, `sheet/`) need to name `Cache` and `SheetEntry`, and `cache/`
imports them, so the types could not live in `cache/` without a cycle of folders (#98). At the root of `src`
they are outside every folder, as `types.ts` is, and the folders import them from there. `cache/index.ts`
re-exports them, so the names that the entries export are the same.

## The logic

```mermaid
flowchart LR
  cacheTypes["cacheTypes.ts"] --> styleDir["style/: StyleObject, WebStyleObject"]
  cacheTypes --> sheetDir["sheet/: SheetEntry, GlobalStyleObject"]
  cacheTypes -.->|"typeof RULE_LAYERS"| cacheDir["cache/cacheState.ts"]
  themeDir["theme/"] --> cacheTypes
  sheetDir --> cacheTypes
  cacheDir --> cacheTypes
  engineDir["engine/, server/"] --> cacheIndex["cache/index.ts"]
  cacheIndex --> cacheTypes
```

## Decisions

- `RuleLayer` is `(typeof RULE_LAYERS)[number]`, read with `import type`, so the list of layers has one
  source (`./cache/cacheState.ts`) and the type cannot drift from it.
- The file is not a folder: the check of imports between folders (`pnpm check:structure`) counts folders, and
  a folder for the types would still be above `style/` and `sheet/`, which it names, and below them, which
  name it.

## Limits

- Only types: an edit that adds a value here belongs in `cache/`.
