# react-testing.ts

## What it does

Re-exports `react-umber/testing`. It is the file of the subpath `umber-style/react/testing`.

## Why it exists

The paths of `umber-style` are grouped by platform, and each mirrors the package of that platform one to one
(#267): `react-umber` is the one place that says what the platform has. Its export conditions are resolved again
from this file.

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react/testing"] --> file["react-testing.ts"] --> u["react-umber/testing"]
```

## What it guarantees

- The same values and types as `react-umber/testing`, with the same identity (`index.test.ts`, `pnpm smoke:packed`).
- No code of its own.
