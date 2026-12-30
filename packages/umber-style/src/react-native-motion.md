# react-native-motion.ts

## What it does

Re-exports `react-native-umber/motion`. It is the file of the subpath `umber-style/react-native/motion`.

## Why it exists

The paths of `umber-style` are grouped by platform, and each mirrors the package of that platform one to one
(#267): `react-native-umber` is the one place that says what the platform has. Its export conditions are resolved again
from this file.

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react-native/motion"] --> file["react-native-motion.ts"] --> u["react-native-umber/motion"]
```

## What it guarantees

- The same values and types as `react-native-umber/motion`, with the same identity (`index.test.ts`, `pnpm smoke:packed`).
- No code of its own.
