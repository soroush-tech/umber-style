# hydratedContext.ts

Build: neutral (no `'use client'`); only client modules import it.

## What it does

`useKeptContext(Context, value)` is called by a provider: it keeps the value of its first render and returns
what wraps its children, so that they can read it. `useHydratedContext(Context)` is called by a reader: the
value of the context, but in the render of a hydration (and on a server) the kept one.
`useHydrationValue(current, rendered)` is the hook under both, also used by `useProviderMark`
(`providerState.md`).

## Why it exists

React hydrates a `Suspense` boundary after the rest of the page. By then the providers have taken the stored
theme and their contexts hold it, while the HTML of the boundary was made with the theme of the server, so
React threw that HTML away (#424). A context holds one value for every reader; only the server snapshot of
`useSyncExternalStore` tells a reader that it is hydrating.

## The logic

```mermaid
flowchart TD
  provider["provider: useKeptContext(Context, value)"] --> first["rendered = the value of the first render"]
  first --> kept["kept context of Context = { value, rendered }"]
  reader["reader: useHydratedContext(Context)"] --> own{"kept.value is the context's value?"}
  own -->|yes| pick["server snapshot = kept.rendered"]
  own -->|"no: an app's own Context.Provider, or none"| same["server snapshot = the value"]
  pick --> uses["useSyncExternalStore(value, server snapshot)"]
  same --> uses
  uses --> when{"a server render or a hydration?"}
  when -->|yes| server["the server snapshot; after a hydration, a second render where the value differs"]
  when -->|no| current["the value, in one render"]
```

## The data

A `WeakMap` from a context to the context of what is kept of it, in `readSharedState`
(`react.kept-contexts@1`): a reader of one copy of the binding finds what a provider of another kept. The
contexts of a prefix keep their shape (`ThemeContext` still holds the theme itself, which apps may read).

Both snapshots are functions kept for each value (a `WeakMap`), so they are the same from render to render.
A new one at each render would make React add an effect to every component that reads, at every render.

## What it guarantees

- A component that the browser mounts reads the current value in its first render, and renders once.
- A component that hydrates while nothing changed since its provider's first render renders once.
- One that hydrates after a change renders twice: with what the server made, then with the current value.

## Decisions

- **The first value of the provider is what the server rendered**, kept in state, not computed again from the
  default or the choices of the request: a provider reads what is above it through the same hooks, so its first render in a
  hydration is the server's, whatever it is made of (the switch, a function theme, a nested provider).
- **The value is told by identity.** An app can give `ThemeContext.Provider` a value of its own below a
  provider of the binding: what is kept there is of another value, and is not read.

## Limits

- An app's own `useContext(ThemeContext)` reads the current theme in a hydration too.
- The view of the theme that function styles read (`ViewContext`) is not kept: it would take a hook in every
  styled component. See `ThemeValue.md`.
