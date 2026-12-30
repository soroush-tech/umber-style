# motion.ts

## What it does

Re-exports the root of `@umber-style/motion`: easing values and the builders of animations. It is the entry `react-hybrid-umber/motion`.

## Why it exists

`react-hybrid-umber` is the one install of its platform: a path of its own for each part, so an app imports only
what it uses. No code of its own.

## The logic

```mermaid
flowchart LR
  app["import from react-hybrid-umber/motion"] --> file["motion.ts"]
  file --> source["export * of the package of the family"]
```

## What it guarantees

- The same values and types as the package it re-exports, with the same identity, under every export
  condition that package has: the condition is resolved again from this file.
