# react-native-testing.ts

## What it does

Re-exports `react-native-umber/testing`. It is the file of the subpath `umber-style/react-native/testing`.

## Why it exists

The paths of `umber-style` are grouped by platform, and each mirrors the package of that platform one to one
(#267): `react-native-umber` is the one place that says what the platform has. Its export conditions are resolved again
from this file.

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react-native/testing"] --> file["react-native-testing.ts"] --> u["react-native-umber/testing"]
```

## What it guarantees

- The same values and types as `react-native-umber/testing`, with the same identity (`index.test.ts`, `pnpm smoke:packed`).
- No code of its own.
