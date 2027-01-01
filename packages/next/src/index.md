# index.tsx

Build: client (`'use client'`). The entry of `@umber-style/next`, the home of `StyleRegistry` on the Next.js
App Router. `next` is a peer dependency of this package.

## What it does

Exports `StyleRegistry`, `StyleRegistryProps` and `UmberCache` from `./StyleRegistry`, and adds nothing. A server
component gets `index.server.tsx` instead.

## Why it exists

`next` is a peer of this package alone, not of the binding that most apps install (#248, #351). The
implementation is here; `@umber-style/react/next` holds only a component that throws and names this package.

## The logic

```mermaid
flowchart LR
  app["import { StyleRegistry } from '@umber-style/next'"] --> file["index.tsx"]
  file --> impl["StyleRegistry.tsx"]
  impl --> writers["storeWriters.ts"]
  impl --> public["@umber-style/react: CacheProvider"]
  impl --> internal["@umber-style/react/internal: the store and its context"]
```

## Decisions

- The registry's context and `registerTexts` stay in the binding, whose components read and write them; this
  package reaches them through `@umber-style/react/internal`, never a copy.
- The package depends on `@umber-style/react` at the exact version and never bundles it, so there is one
  copy of the registry's context (`pnpm smoke:packed` checks one core and that a component's styles reach the registry).
- `next` and `react` are optional peers, as every peer of a binding is, because the umbrella depends on this
  package and a required peer would put both in an app that installs the umbrella for Vue.
- The directive is on this file alone: the build bundles the other files of the package into its one output.

## Limits

- This package's test of the entry shows it renders and never warns; the behaviour is tested beside
  `StyleRegistry.tsx` and `storeWriters.ts`.
