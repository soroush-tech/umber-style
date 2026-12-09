# useSwitchName.ts

## What it does

`useSwitchName({ key, set, controlled, element })`, the hook that both providers of the client build
(`ThemeProvider` and the browser part of the server one, `ProviderScope`) call: the name that the switch of the
provider shows, or undefined while none is chosen (the provider shows its default).

## Why it exists

A provider with a switch has to read the store, register its names, take what the script put on the element,
and write the attribute of the page. Two providers do it; one hook keeps them equal.

## The logic

```mermaid
flowchart TD
  render["render"] --> read["useSyncExternalStore: the store's name of the key; undefined on the server and in a hydration render"]
  read --> controlled{"the theme prop gave a name?"}
  controlled -->|yes| name["that name"]
  controlled -->|no| name2["the stored name"]
  mount["layout phase of the first commit"] --> register["register(key, names, storageKey, controlled)"]
  register --> adopt{"controlled?"}
  adopt -->|no| take["adopt the stored choice, else the attribute of the element, or of <html> for the page"]
  take --> changed{"the name changed?"}
  changed -->|yes| again["render again now, in the same commit"]
  adopt -->|yes| none["nothing is taken"]
  name --> page{"the page's switch and a name?"}
  name2 --> page
  page -->|yes| write["<html> attribute = name, in a layout effect"]
  page -->|no| own["a nested provider renders its own attribute"]
```

## What it guarantees

- The first render of a hydration agrees with the HTML: the store is read with `undefined` as the server snapshot.
- The page's `<html>` is written only when a name is known: a page that has no script and nothing chosen keeps
  what is there.
- A provider that holds no switch (`key` undefined) subscribes to nothing and registers nothing.

## Decisions

- **The name is taken in a layout effect**, not in the render: reading the DOM or the storage in a render would
  make the hydration render differ from the server's. A layout effect runs after the hydration commit and before
  the paint, so a page that no script ran for (rendered only on the client) paints the stored choice at once, with
  no frame of the default. The `<html>` attribute is written in a layout effect for the same reason.
- **`rerender()` after `adopt`**: `useSyncExternalStore` subscribes in a passive effect, which for a render that
  is not a discrete event may run after the paint, so a name taken in the layout effect would still wait for it.
  The hook renders again itself when `adopt` changed the name; that render is synchronous and still before the
  paint. It does nothing when the name did not change, so a page with the script pays no extra render.
- **A plain `useLayoutEffect`, not an isomorphic helper**: the repository has none, `ProviderScope` calls
  `React.useLayoutEffect` as well, and React 19 (the peer range) no longer warns about a layout effect in a server
  render, where it does not run.
- **A controlled provider ignores the store** and takes nothing from the element. Its `theme` prop is the truth.
  It gives the name in its registration, so the store's `read` (and `useSwitchTheme`) shows it too; the effect
  re-runs when the prop changes, and the store tells the listeners.
- **A namespace import of React**, as `ProviderScope` has: the server build of React has no hooks.

## Limits

- A page with no script restores the stored choice in the first commit, so its first paint is right; the first render itself still has the default (it must match the server's HTML), so a component that reads the name in a layout effect of its own sees the default there.
