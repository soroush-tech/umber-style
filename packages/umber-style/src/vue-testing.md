# vue-testing.ts

## What it does

Re-exports `vue-umber/testing`. It is the file of the subpath `umber-style/vue/testing`.

## Why it exists

The paths of `umber-style` are grouped by platform, and each mirrors the package of that platform one to one
(#267): `vue-umber` is the one place that says what the platform has. Its export conditions are resolved again
from this file.

## The logic

```mermaid
flowchart LR
  a["import from umber-style/vue/testing"] --> file["vue-testing.ts"] --> u["vue-umber/testing"]
```

## What it guarantees

- The same values and types as `vue-umber/testing`, with the same identity (`index.test.ts`, `pnpm smoke:packed`).
- No code of its own.
