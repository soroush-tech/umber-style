# ThemeValue.tsx

Build: client (`'use client'`).

## What it does

`createThemeValue(holder, contexts)` makes the readers of the theme for one style: `useTheme` (the real
theme), `useThemeView` (the view that function styles read), `useThemeClass` (the class of the nearest
nested wrapper) and `ThemeScope` (that wrapper again, around children). `readMarkKey` gives the key under
which a provider is marked. It re-exports `createThemeContexts` and `ThemeContexts` from `ProviderScope.tsx`.

## Why it exists

Every component that styles itself with a function, and every app component that reads the theme, needs the
same answer: the nearest provider's theme, else the base theme, else an empty theme. Keeping the readers in
one file keeps that rule in one place. `../style/createStyle.ts` and `ThemeProvider.tsx` import it.

## The logic

```mermaid
flowchart TD
  useTheme["useTheme()"] --> hydrating["useHydratedContext(ThemeContext): in a hydration the theme the server rendered"]
  hydrating --> ctx{"ThemeContext set?"}
  ctx -->|yes| real["completeTheme(that theme, holder, prefix)"]
  ctx -->|no| own["holder.givenTheme or empty theme"]
  view["useThemeView(cache)"] --> local{"cache given?"}
  local -->|no| viewctx{"use(ViewContext) set?"}
  viewctx -->|yes| given["return the view of the provider"]
  viewctx -->|no| build["createThemeView(completeTheme(use(ThemeContext), holder, prefix) or own)"]
  local -->|yes| build2["holder.withCache(cache).createThemeView(...)"]
  scope["useScope()"] --> marks["useProviderMark(use(marks), readMarkKey)"]
  marks --> cls["useThemeClass: scope.className"]
  marks --> wrap["ThemeScope: wrapper element again, or Fragment"]
```

## The data

`ThemeHolder<T>` is `Pick<Engine<T>, 'cache' | 'givenTheme' | 'tokenOptions' | 'createThemeView' | 'withCache'>`:
the part of an engine the readers need; `tokenOptions` says which values of a theme are raw, for
`completeTheme`. The mark key is the cache prefix, or the `Cache` itself when it is not the
engine's own.

## What it guarantees

- In the render of a hydration `useTheme`, `useThemeClass` and `ThemeScope` give what the server rendered,
  also in a `Suspense` boundary that hydrates after the providers took the stored theme; then the current one
  (`hydratedContext.md`, #424). A component that the browser mounts gets the current one at once.
- The theme given as a base theme is read; a theme that a provider gave through `adoptTheme` is not, since it
  would outlive that provider.
- `useThemeView` reads `ThemeContext` with `use` and only when it must build a view, so a component that
  reads a view that was given renders again only when the view changes.
- `ThemeScope` with no nested provider renders its children in a Fragment.
- A theme that a provider of the server build gave with no base theme under it (no style of the client
  build of its prefix was loaded when it rendered, see `ProviderScope.md`) is read merged over the base
  theme of this style (`completeTheme`), by `useTheme` and by the view: a component makes the same class
  whether its style was loaded before the provider rendered or after. The hidden members of the base theme
  (helpers on `breakpoints`) come with it where the raw values are the same, and not where they differ
  (`crossedTheme.md`). Any other theme is read as it is.

## Decisions

- A provider of the server build sets `ViewContext` to `undefined`; the view is then made from the real theme.
- `ViewContext` is read with `use`, not `useContext` (#88). A styled component with no function style reads
  the view only when its `style` holds a handle of a sheet, through `useStyle`: in one render and not in
  another. React lets `use` be called conditionally, and counts `useContext` among the hooks of a render in
  development, where a change of their order is an error. Both subscribe the component to the context the
  same way.
- Under a `CacheProvider` the view is made by the engine over that cache, so references name that cache's
  variables.
- The contexts are shared by prefix (see `ProviderScope.tsx`), not made here.

## Limits

- The view has no such read, as it would take a hook in every styled component. The views of two themes are
  the same object where only variables differ, so class names agree. Where they differ in a part that is not a
  variable, a styled component that hydrates late under a nested provider, or under a provider of the server
  build, is given the class of the current theme while the DOM keeps the server's.
- `useTheme` below a server-build provider reads the theme the browser part of that provider puts in
  `ThemeContext`; it holds plain data only (what `plainTheme.ts` keeps).
