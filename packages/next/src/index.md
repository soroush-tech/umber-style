# index.tsx

Build: client (`'use client'`). The one file of `@umber-style/next`, the recommended home of `StyleRegistry`
on the Next.js App Router. `next` is a peer dependency of this package.

## What it does

Re-exports `StyleRegistry`, `StyleRegistryProps` and `UmberCache` from `@umber-style/react/internal`, and
adds nothing. The component, its store of a request, the hook of Next.js and the cache handling are in the
binding, in `packages/react/src/registry/StyleRegistry.md`.

## Why it exists

`next` is a peer of this package alone, not of the binding that most apps install (#248). The implementation
stays in the binding because the registry is a context made in the binding's modules: a copy here would give the
components a registry they never write to. `@umber-style/react/next` is the same component with a warning,
kept until 1.0; this package never warns.

## The logic

```mermaid
flowchart LR
  app["import { StyleRegistry } from '@umber-style/next'"] --> file["index.tsx"]
  file --> internal["@umber-style/react/internal"]
  internal --> impl["packages/react/src/registry/StyleRegistry.tsx"]
```

## Decisions

- A re-export, never a wrapper: no second component, nothing to keep in step with the binding.
- The package depends on `@umber-style/react` at the exact version and never bundles it, so there is one
  copy of the registry's context (`pnpm smoke:packed` checks one core and that a component's styles reach the registry).
- `next` and `react` are optional peers, as every peer of a binding is, because the umbrella depends on this
  package and a required peer would put both in an app that installs the umbrella for Vue.

## Limits

- The tests of the component are in `packages/react/src/registry/`; this package's test shows it renders and
  never warns.
