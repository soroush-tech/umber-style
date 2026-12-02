# Direction.ts

Build: both. One file serves the client build and the server build: it has no hook and no context.

## What it does

`createDirection(styled)` returns `Direction`: `<Direction dir="ltr">...</Direction>` renders its children in a
`div` with that `dir` attribute: a nested area of the other direction than the page (a canvas, a code sample
in a right-to-left page), or the whole app when the app wraps itself in it. The wrapper has the class of a
styled component of the default style whose style is `display: contents`, so it takes no space.
`DirectionProps` is its props. The entries (`../index.ts`, `../index.server.ts`) call it with the `styled` of
their own default style and export the result.

## Why it exists

`:dir()` reads the `dir` of the nearest element that has one, so an area of the other direction needs an
element of its own with `dir`. The direction is the attribute and nothing else: no context and no hook, so
the same component works in React server components, a server render and the browser. An app that does not
wrap itself in it writes `dir` on `<html>` and changes it at run time. The component lives in the binding,
under the same name in each one, so the plugin package `@umber-style/rtl` knows no framework.

The `styled` it takes is typed `Styled<ThemeRefs<Theme>>`, as the default style's is (#11).

## The logic

```mermaid
flowchart LR
  entry["entry: createDirection(styled of its default style)"] --> wrapper["Wrapper: styled('div', name Direction), display: contents"]
  props["Direction({ dir, children })"] --> element["Wrapper with dir, around the children"]
  wrapper --> element
  element --> rules["its class and rule, written by the binding as for any styled component of its build"]
```

## What it guarantees

- No `style` attribute: the wrapper takes no space through an engine class.
- No context and no hook: it renders in server components (`fixtures/next-rtl`), and the server build of the
  package may import this file (`../serverGuard.test.ts`).
- Its class is `<prefix>-direction-root-<hash>`, of the default style's prefix, and its rule is the
  binding's to write: in the sheet in the browser, as a style element on a server, in the cache of a
  `CacheProvider` under one.

## Decisions

- A factory over `styled`, called by each entry, because the file cannot import the entry (a folder never
  imports the entry) and the two builds have a `styled` of their own: the wrapper is made through the
  default style that the entry holds, so it takes its prefix and cache.
- Rejected: a hook that reads and writes `<html dir>`. The attribute is the app's, as `lang` is.

## Limits

- The wrapper is a `div`: it may not go where a `div` may not (inside a `p`).
- Alone it sets the attribute; both directions of a class come from `rtl()` of `@umber-style/rtl` in `configure`.
- The run in server components is proven end to end (`e2e/helpers/rtl.ts`) and, in the server build, by
  `Direction.server.test.tsx`.
