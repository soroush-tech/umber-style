# reactDirection.ts

## What it does

`Direction` of `@umber-style/rtl/react`: `<Direction dir="ltr">...</Direction>` renders its children in a
`div` with that `dir` attribute: a nested area of the other direction than the page (a canvas, a code sample
in a right-to-left page), or the whole app when the app wraps itself in it. The wrapper has the class of a
styled component of the default style of `@umber-style/react`, whose style is `display: contents`, so it
takes no space. `DirectionProps` is its props.

## Why it exists

`:dir()` reads the `dir` of the nearest element that has one, so an area of the other direction needs an
element of its own with `dir`. The direction is the attribute and nothing else: no context and no hook, so
the same component works in React server components, a server render and the browser. An app that does not
wrap itself in it writes `dir` on `<html>` and changes it at run time.

## The logic

```mermaid
flowchart LR
  module["module load"] --> wrapper["Wrapper: styled('div', name Direction) of the default style, display: contents"]
  props["Direction({ dir, children })"] --> element["Wrapper with dir, around the children"]
  element --> rules["its class and rule, written by the binding as for any styled component of its build"]
```

## What it guarantees

- No `style` attribute: the wrapper takes no space through an engine class.
- No context and no hook: it renders in server components (`fixtures/next-rtl`).
- Its class is `<prefix>-direction-root-<hash>`, of the default style's prefix, and its rule is the
  binding's to write: in the sheet in the browser, as a style element on a server, in the cache of a
  `CacheProvider` under one.

## Decisions

- Made over `styled` of `@umber-style/react`, an optional peer of the package: the binding renders the
  class in both of its builds, and the root entry of this package stays free of any framework.
- Rejected: a hook that reads and writes `<html dir>`. The attribute is the app's, as `lang` is.

## Limits

- The wrapper is a `div`: it may not go where a `div` may not (inside a `p`).
- Its run in server components is proven end to end (`e2e/helpers/rtl.ts`), not by a unit test of the
  server build.
