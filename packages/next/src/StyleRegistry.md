# StyleRegistry.tsx

Build: client. Imported by `index.tsx`, which carries the `'use client'` directive of the package. The one
file of the family that imports `next`.

## What it does

`StyleRegistry` is the style registry of the Next.js App Router. An app adds it once, around the page,
in its root layout (a server component may render it: it is a client component). For each request it
makes a store (`packages/react/src/server/styleRegistry.ts`), gives it to the components below through a
context of the binding, and writes what they registered with `useServerInsertedHTML`, which Next.js calls on
every flush of the stream.

- The components of the server build hand it their texts through `NonceStyles` (in a request with a
  nonce: without one React hoists their elements as before).
- The client components of each style hand it the texts of their classes, of the theme and of the global
  rules (`packages/react/src/style/createStyle.ts`); under `cache` they write into that cache, which the registry watches.

## Why it exists

So that an app on the App Router writes no registry of its own, and so that the styles of server
components under a nonce are never in place among the elements of the page (see `packages/react/src/server/styleRegistry.md`).

## The logic

```mermaid
flowchart TD
  props["children, cache"] --> store["useState: a store for the request"]
  store --> given{"cache given?"}
  given -->|yes| watch["watchCache(cache, store)"]
  given -->|no| mark["markRegistryRendered"]
  watch --> mark
  mark --> hook["useServerInsertedHTML: renderRegistered(store)"]
  hook --> wrap{"cache given?"}
  wrap -->|yes| provider["CacheProvider value cache, around children"]
  wrap -->|no| plain["children"]
  provider --> ctx["registry context value store"]
  plain --> ctx
```

## The data

- `StyleRegistryProps`: `children`, and `cache`, an `UmberCache` made for the request.

## What it guarantees

- One store for each request (the state of the component), so two requests never share what they wrote.
- No nonce prop: each text carries the nonce the engine already had for it (the request's, from a nonce
  source or the cache).
- In the browser it renders the same tree as on the server, and the callback of the hook is never called.

## Decisions

- `UmberCache`, the type of `cache`, is re-exported here (#108): a library that hands `StyleRegistry` on names it through `@umber-style/next`. This package is checked on its own declarations (`scripts/public-types.md`).
- `cache` is optional. With it the client components below use that cache, as under the registry an app
  writes by hand, and the output is the same as that registry's, with `data-umber-registry` on the element
  (`StyleRegistry.test.tsx`). Without it they keep the engine's own cache, which lives as long as the server, so its
  new rules cannot be what a request sends: the registry takes the texts of each class they render.
- The hook is imported from `next/navigation`, its public module.
- The implementation is here and `next` is a peer of this package alone (#351). The registry is a context made
  in the binding's modules, so the store's context and `registerTexts` stay there and come through
  `@umber-style/react/internal`: a copy here would hand the components a registry they never write to
  (`pnpm smoke:packed` checks one core and that a component's styles reach the registry). `CacheProvider` comes
  from the binding's main entry.

## Limits

- Run on Next.js 16.3.8 and 16.4.6 (Turbopack, production build and development server), the versions of
  the peer range `^16.3.0` that CI runs; on 16.4.6 also on the edge runtime and under partial prerendering
  (`fixtures/next-ppr`). Under partial prerendering the static shell is rendered at build time, and the
  render of the request renders its client components again: the rules of their classes are written in
  both, so they are in the head twice. A nonce policy does not work there (the framework's scripts of the
  shell have no nonce); see the Limits of `docs/server-rendering.md`.
- A client-side navigation renders no HTML: the hook does nothing there. The rules of a navigation are
  written by the browser (`NonceStyles`, the engine's cache).
- The tests of the server components build and of one style rendered by both builds import
  `createStyle.server` of the binding by its path: no public entry gives `bindEngine` with a request cache of a test.

## Theme choices

The server components build (`index.server.md`) gives a `choices` prop that the public type does not have.
`ChoicesRoot` of the binding puts it above every provider of the page, on the server render and in the
hydration, and keeps the first value.

```mermaid
flowchart LR
  prop["choices from the server components build"] --> root["ChoicesRoot"]
  root --> providers["every ThemeProvider below"]
```
