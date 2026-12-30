# react-native-motion-hooks.ts

## What it does

Re-exports `react-native-umber/motion/hooks`. It is the file of the subpath `umber-style/react-native/motion/hooks`.

## Why it exists

The paths of `umber-style` under a platform mirror the package of that platform one to one (#267).

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react-native/motion/hooks"] --> file["react-native-motion-hooks.ts"] --> u["react-native-umber/motion/hooks"]
```

## What it guarantees

- The same values and types as `react-native-umber/motion/hooks`, with the same identity (`index.test.ts`).
