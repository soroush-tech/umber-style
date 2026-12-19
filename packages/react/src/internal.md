# internal.ts

## What it does

The entry `@umber-style/react/internal`. It re-exports what a sibling package of the family needs from
the binding and an app never does. Today that is `@umber-style/next`, whose `StyleRegistry` is made of:

- the registry of a request (`./server/styleRegistry.ts`): `createRegistryStore`, `getRegistryContext`,
  `markRegistryRendered`, `renderRegistered` and `watchCache`, with the type `StyleRegistryStore`;
- for the tests of that package, which build a page of the server components build around its component:
  `bindServerEngine` (the `bindEngine` of the server components build) and the type `CacheFunction`.

`CacheProvider` and `createStyle`, which the registry and those tests also use, are public: the package
imports them from the main entry.

Same status and wording as `@umber-style/core/internal`: nothing between releases, a name here may change
shape or go in any version, a patch included. The umbrella `umber-style` does not re-export it, and
`index.ts` does not export these names (`internal.test.ts` checks that the two entries share none).

## Why it exists

`StyleRegistry` moved to its own package (#248) so that `next` is a peer of that package alone. It still
has to be made of the registry the binding's components write into, which is a context of this package's
modules: the package imports it through this entry, so the two share the module, never a copy.

## Decisions

- One build, client only, no `react-server` condition: as the `./next` entry it replaces, the registry is
  loaded by a `'use client'` module. The entry holds the server build's `bindEngine` only for tests; it loads
  no server context until a call asks for it (`React.cache` is read when a request slot is made).
- The tests' helper is here rather than behind a second entry: one entry, with the one status.

## The logic

```mermaid
flowchart LR
  registry["./server: the registry of a request"] --> entry["internal.ts"]
  styles["./style/index.server: bindEngine, as bindServerEngine"] --> entry
  entry --> next["@umber-style/next"]
  entry -. "not re-exported" .-> umbrella["umber-style"]
```
