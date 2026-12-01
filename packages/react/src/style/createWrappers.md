# createWrappers.ts

Build: both. The client build (`createStyle.ts`, `defaultStyle.ts`) and the server components build
(`createStyle.server.ts`, `defaultStyle.server.ts`) import it. It has no `'use client'`, calls no hook of
React and makes no context, so `../serverGuard.test.ts` lets the server build reach it.

## What it does

`createWrappers(useTheme, useStyle)` returns `withTheme` and `withStyle` over the two functions of one
style: it calls `createComponentWrappers` of `@umber-style/core/internal` with them and React's
`createElement`. What the wrappers do, the statics they keep, their display names and the way they pass
`ref` are in the core's sidecar (`packages/core/src/engine/createComponentWrappers.md`).

The value is what the function gives in the render of the wrapper: in the client build the nearest
provider (and under a `CacheProvider` its cache's entries), in the server components build the base theme
and the entries resolved against it, the plain functions of that build. The default styles pass their own
`useTheme` and `useStyle`, which bind the style only when called: wrapping a component at module level
leaves `configure` open.

## Why it exists

The four places that make a style call one function with two arguments, and `createElement` is imported
once. The logic is in the core, shared with the React Native binding.

## The logic

```mermaid
flowchart LR
  callers["createStyle, defaultStyle, createStyle.server, defaultStyle.server"] --> create["createWrappers(useTheme, useStyle)"]
  create --> core["createComponentWrappers({ useTheme, useStyle, createElement of React })"]
  core --> out["withTheme, withStyle"]
```

## What it guarantees

- `theme` is the value of `useTheme()`, and `styles` the value of `useStyle(sheet)` (the same entry
  objects), in the same place: `createWrappers.test.tsx` (nested providers, object and function sheets,
  `ref`, statics, display names, the default style), `createWrappers.ssr.test.tsx` (the server render of a
  client component), `createWrappers.server.test.tsx` (the server components build).

## Decisions

- The types (`WrappedComponent`, `StyleWrapper` in `../types.ts`, and `PropsTaking`, re-exported there from
  the core) follow the props of the component: `C` is inferred, its props must take the value at `theme`
  (or `styles`), and the wrapper's props are `ComponentPropsWithRef<C>` without that name.
