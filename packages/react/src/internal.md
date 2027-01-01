# internal.ts

## What it does

The entry `@umber-style/react/internal`. It re-exports what a sibling package of the family needs from
the binding and an app never does. Today that is the store of the style registry (`./server`):
`createRegistryStore`, `getRegistryContext`, `markRegistryRendered`, `registerTexts` and the type
`StyleRegistryStore`, which `StyleRegistry` of `@umber-style/next` is made of, and `ChoicesRoot` (`./choices`),
with which it gives the providers the theme choices of a request.

Same status and wording as `@umber-style/core/internal`: nothing between releases, a name here may change
shape or go in any version, a patch included. The umbrella `umber-style` does not re-export it, and
`index.ts` does not export these names (`internal.test.ts` checks that the two entries share none).

## Why it exists

`StyleRegistry` is in `@umber-style/next`, so that `next` is a peer of that package alone (#248, #351). The
components of the binding write their style texts into the store of the nearest registry, through a context
made in the binding's modules, so the context and what writes the store stay here and the registry takes them
from this entry: the two share the module, never a copy.

## Decisions

- One build, client only, no `react-server` condition: the registry is loaded by a `'use client'` module.
- Only what the registry cannot do without: what writes the store into the stream is the registry's own.
- The entry imports no `next`, so it loads in any program.

## The logic

```mermaid
flowchart LR
  store["./server: the store and its context"] --> entry["internal.ts"]
  entry --> next["@umber-style/next: StyleRegistry"]
  store --> components["the binding's components"]
  entry -. "not re-exported" .-> umbrella["umber-style"]
```
