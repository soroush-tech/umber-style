# internal.ts

## What it does

The entry `@umber-style/react/internal`. It re-exports what a sibling package of the family needs from
the binding and an app never does. Today that is `StyleRegistry` with its props type and `UmberCache`
(`./registry`), which `@umber-style/next` re-exports as its own public API.

Same status and wording as `@umber-style/core/internal`: nothing between releases, a name here may change
shape or go in any version, a patch included. The umbrella `umber-style` does not re-export it, and
`index.ts` does not export these names (`internal.test.ts` checks that the two entries share none).

## Why it exists

`StyleRegistry` moved to its own package (#248) so that `next` is a peer of that package alone, and the old
entry `@umber-style/react/next` was then kept, deprecated, until 1.0. The implementation therefore lives in the
binding, once, and `@umber-style/next` gets it through this entry: the registry is a context of the binding's
modules, so the two share the module, never a copy, and there is no logic to keep in step.

## Decisions

- One build, client only, no `react-server` condition: the registry is loaded by a `'use client'` module.
- The entry imports `next/navigation` through the registry, so only a program that has `next` loads it (the
  `next` peer of `@umber-style/next`); `pnpm smoke:packed` loads it through `@umber-style/next`, not on its own.
- No warning here: the deprecation is on `./next` alone.

## The logic

```mermaid
flowchart LR
  registry["./registry: StyleRegistry"] --> entry["internal.ts"]
  entry --> next["@umber-style/next, no warning"]
  registry --> old["next.tsx, deprecated, warns once"]
  entry -. "not re-exported" .-> umbrella["umber-style"]
```
