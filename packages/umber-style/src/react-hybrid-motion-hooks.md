# react-hybrid-motion-hooks.ts

## What it does

Re-exports `react-hybrid-umber/motion/hooks`. It is the file of the subpath `umber-style/react-hybrid/motion/hooks`.

## Why it exists

The paths of `umber-style` under a platform mirror the package of that platform one to one (#267).

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react-hybrid/motion/hooks"] --> file["react-hybrid-motion-hooks.ts"] --> u["react-hybrid-umber/motion/hooks"]
```

## What it guarantees

- The same values and types as `react-hybrid-umber/motion/hooks`, with the same identity (`index.test.ts`).
