# rtl.ts

## What it does

Re-exports everything of `@umber-style/rtl` (`export * from '@umber-style/rtl'`): `rtl`, `dir`, `keep`
and their types. It is the file of the subpath `umber-style/rtl`.

## Why it exists

The umbrella gives one install name for every package an app uses with a binding, and `rtl()` is the
plugin of `configure` that writes both directions of a class. An app that installs `umber-style` alone
gets it without a second dependency line. The plugin knows no framework, so one file serves every
binding.

## The logic

```mermaid
flowchart LR
  pkg["@umber-style/rtl"] --> file["rtl.ts"]
  file --> sub["umber-style/rtl"]
```

## What it guarantees

- The names are those of `@umber-style/rtl`, with the same identity (`umberSubpaths.test.ts`).
- `@umber-style/rtl` is a dependency of the umbrella (`workspace:*`), so the subpath resolves on install.
- No code of its own.
