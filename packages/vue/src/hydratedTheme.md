# hydratedTheme.ts

## What it does

`provideRenderedTheme` is called by a provider that hydrates under a switch: it keeps what it gives at that
moment (the theme, the nested themes and the wrapper) for the components below. `holdRenderedTheme` is called
by a reader in `setup`: in a component that hydrates it gives a computed ref that holds what was kept until the
component is mounted, and the provider's value after that.

## Why it exists

A lazy component, or an `async setup` under `Suspense`, hydrates after its providers have mounted. By then
they have taken the stored theme, while the HTML was made with the theme of the server, so Vue found a
mismatch (#425). A provider gives one ref to every reader; only the reader knows that it is hydrating.

## The logic

```mermaid
flowchart TD
  provider["provider setup"] --> keep{"hydrating, and a switch here or above?"}
  keep -->|yes| kept["provide keys.rendered = theme, nested, wrapper as they are now"]
  keep -->|no| pass["nothing: what is above is inherited"]
  reader["useTheme, useThemeClass, ThemeScope, a provider reading above"] --> late{"something kept, hydrating, in setup?"}
  late -->|no| live["the provider's ref itself"]
  late -->|yes| held["computed: the kept part until onMounted, then the live ref"]
  held --> same{"the two differ?"}
  same -->|yes| again["a second render, before the paint"]
  same -->|no| none["no render"]
```

## What it guarantees

- A component that the browser mounts, and every component of a page with no switch, reads the provider's ref
  itself: the same reads and renders as with no hydration.
- A component that hydrates while the kept value is still the current one renders once.
- A provider that hydrates late derives its own theme, its function theme and its wrapper from the kept
  values, and keeps those for what is below it, so a late part may hold providers and switches of its own.

## Decisions

- **The first value of the provider is what the server rendered**, so nothing is computed a second time from
  the default or the choices of the request: a provider that hydrates late reads above it what was kept, so its first value
  is the server's too.
- **Every hydrating component under a switch is held**, also one that hydrates before its provider mounts: in
  `setup` an async component cannot be told from one that renders at once.
- **Hydration is told by `vnode.el`** (as `themeChoices.ts` does), and `setup` by the current scope being the
  component's own.

## Limits

- Both checks are how Vue works and not a documented API of it.
- `useTheme()` called outside `setup` (in a functional component or a render function) gives the current
  theme: a component that hydrates late there is a mismatch.
- The view of the theme that function styles, `useStyle` and `Global` read is not held, as `styled` has no
  `setup`. Views of two themes differ only where the themes differ in a part that is not a variable; there, under
  a nested provider or a `CacheProvider`, a part that hydrates late is given the class of the current theme.
