# react-rtl.ts

## What it does

Re-exports `react-umber/rtl`. It is the file of the subpath `umber-style/react/rtl`.

## Why it exists

The paths of `umber-style` are grouped by platform, and each mirrors the package of that platform one to one
(#267): `react-umber` is the one place that says what the platform has. Its export conditions are resolved again
from this file.

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react/rtl"] --> file["react-rtl.ts"] --> u["react-umber/rtl"]
```

## What it guarantees

- The same values and types as `react-umber/rtl`, with the same identity (`index.test.ts`, `pnpm smoke:packed`).
- No code of its own.
