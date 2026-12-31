# providerState.ts

Build: neutral (no `'use client'`); the client build of the binding imports it, and `ProviderScope.tsx` re-exports it.

## What it does

It holds what every provider shares, apart from the component that is the browser part of a server-build
provider: the marks (which provider is above, for each engine), the theme contexts of one prefix, the
registry of styles by prefix (with the default style's claim), the set of themes given with no base theme
under them, and `completeTheme`, which reads such a theme over the base theme of its reader's engine.

## Why it exists

These were in `ProviderScope.tsx`, a `'use client'` module that the client `ThemeProvider.tsx`,
`ThemeValue.tsx` and the styles import for them. A module is measured with everything it imports
(`scripts/client-size.md`), so the client entry carried the whole of `ProviderScope` (its rule makers, the
set rules, `NonceStyles`, `keepRootRule`, `resolveScopeSet`) on every page, though a page that has no
provider of the server build never renders it (#187). `ProviderScope` is reached by reference from
`ThemeProvider.server.ts` and loads as a client module of its own when a server-build provider is used; the
client entry reaches only this file. No logic changed: the code moved as it was, and `ProviderScope.tsx`
re-exports these names so its tests and the server build read the same ones.

## The logic

```mermaid
flowchart TD
  client["client ThemeProvider, ThemeValue, createStyle"] --> state["providerState.ts"]
  scope["ProviderScope.tsx (client module, by reference from the server build)"] --> state
  state --> marks["getMarksContext, addMark: one context shared by every copy"]
  state --> mark["useProviderMark: the mark of a key; in a hydration its provider's first one"]
  mark --> hydrated["hydratedContext.ts: useHydrationValue"]
  state --> prefix["readPrefixStyle, claimPrefixStyle: contexts and holder of a prefix"]
  state --> complete["completeTheme: a theme in unbased gets mergeCrossed over the holder's base theme"]
  complete --> crossed["crossedTheme.ts"]
```

## The data

The same as in `ProviderScope.md`: `ProviderMarks`, `PrefixStyle` with its `CrossingHolder`, and the `unbased`
`WeakSet`, all in `readSharedState` entries (`react.marks@1`, `react.prefix-styles@1`,
`react.unbased-themes@1`) so a provider of one copy of the binding is seen by a style of another.

## Decisions

- No `'use client'` here: only client modules import it, and a directive would make every export a
  reference if a server file ever imported it.
- `ProviderScope.tsx` re-exports the names rather than the callers of other files all changing, so the tests
  and the server build keep one import path for them.
