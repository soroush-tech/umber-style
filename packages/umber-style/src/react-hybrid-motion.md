# react-hybrid-motion.ts

## What it does

Re-exports `react-hybrid-umber/motion`. It is the file of the subpath `umber-style/react-hybrid/motion`.

## Why it exists

The paths of `umber-style` are grouped by platform, and each mirrors the package of that platform one to one
(#267): `react-hybrid-umber` is the one place that says what the platform has. Its export conditions are resolved again
from this file.

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react-hybrid/motion"] --> file["react-hybrid-motion.ts"] --> u["react-hybrid-umber/motion"]
```

## What it guarantees

- The same values and types as `react-hybrid-umber/motion`, with the same identity (`index.test.ts`, `pnpm smoke:packed`).
- No code of its own.
