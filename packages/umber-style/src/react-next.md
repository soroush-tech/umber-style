# react-next.ts

## What it does

Re-exports `@umber-style/next` (`export * from '@umber-style/next'`): the component `StyleRegistry` and the
types `StyleRegistryProps` and `UmberCache`. It is the file of the subpath `umber-style/react/next`.

## Why it exists

The umbrella gives each entry of a binding as a subpath, and the Next.js registry is a package of its own
(#248), the one that imports `next`. It gets a subpath of its own here for the same reason as
`react-native/animated`: `umber-style/react` and `umber-style/react-hybrid` must not load `next`, which an
app off the App Router does not have.

## The logic

```mermaid
flowchart TD
  a["umber-style/react/next"] --> file["react-next.ts"]
  file --> pkg["@umber-style/next, a 'use client' file"]
  pkg --> lib["next/navigation, a peer of that package"]
```

## What it guarantees

- `StyleRegistry` is the package's component itself, and the only name of the entry at run time
  (`reactNext.test.ts`; `pnpm smoke:packed` compares the packed files with `require`).
- No code of its own, and no `'use client'`: the package's file has the directive, and a server
  component that imports this subpath gets the reference of the client component from it. The partial
  prerendering fixture (`fixtures/next-ppr`) imports the registry from this subpath in its root layouts.

## Decisions

- `@umber-style/next` is a dependency of the umbrella; the umbrella keeps its own optional `next` peer, with
  the range of that package.
- No `react-server` condition: the registry is a client component, the same file in both builds.

## Limits

- Node loads the built file with `require` only, as the package's own entry: `next` has no exports map, so
  an ES module cannot import `next/navigation` in Node. Inside Next.js its bundler resolves it.
