# vue-motion-hooks.ts

## What it does

Re-exports `vue-umber/motion/hooks`. It is the file of the subpath `umber-style/vue/motion/hooks`.

## Why it exists

The paths of `umber-style` under a platform mirror the package of that platform one to one (#267).

## The logic

```mermaid
flowchart LR
  a["import from umber-style/vue/motion/hooks"] --> file["vue-motion-hooks.ts"] --> u["vue-umber/motion/hooks"]
```

## What it guarantees

- The same values and types as `vue-umber/motion/hooks`, with the same identity (`index.test.ts`).
