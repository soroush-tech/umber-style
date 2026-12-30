# react-hybrid-is-prop-valid.ts

## What it does

Re-exports `react-hybrid-umber/is-prop-valid`, the default export too. It is the file of the subpath `umber-style/react-hybrid/is-prop-valid`.

## Why it exists

The paths of `umber-style` are grouped by platform, and each mirrors the package of that platform one to one
(#267): `react-hybrid-umber` is the one place that says what the platform has. Its export conditions are resolved again
from this file.

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react-hybrid/is-prop-valid"] --> file["react-hybrid-is-prop-valid.ts"] --> u["react-hybrid-umber/is-prop-valid"]
```

## What it guarantees

- The same values and types as `react-hybrid-umber/is-prop-valid`, with the same identity (`index.test.ts`, `pnpm smoke:packed`).
- No code of its own.
