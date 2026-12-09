# useSwitchTheme.ts

## What it does

`useSwitchTheme<Themes>(switchKey?)` returns `[name, setTheme]` for one switch of the store of the core: the
switch of the page (no key), or that of the nested provider given that `switchKey`. `Themes` is
`typeof themes` and is type only: it limits `setTheme` to the names of `themes` and types `name`.

## Why it exists

Switching a theme from a button should not need the provider's state or a context: the store holds the name,
the provider follows it, and any component reads or sets it by the key. The hook is the React face of
`themeSwitch` (`@umber-style/core`), with the names the other bindings use.

## The logic

```mermaid
flowchart TD
  use["useSwitchTheme(key)"] --> key["key = switchKey or the page's"]
  key --> read["useSyncExternalStore: store.read(key), undefined on the server"]
  key --> setter["setTheme(name) = store.set(key, name)"]
  read --> tuple["[name, setTheme]"]
  setter --> tuple
  setter --> check{"a provider holds the key and the name is one of its names?"}
  check -->|no| warn["warning in development, ignored"]
  check -->|yes| write["localStorage, then the listeners: the provider writes the attribute"]
```

## What it guarantees

- `name` is undefined in a server render and in a hydration render, then the name the script put on the
  element; it is not the default while nothing is known.
- Under a controlled provider `name` is its `theme` prop (after mount); `setTheme` stores the choice, but the
  shown name stays the prop's.
- `setTheme` keeps its identity for a key, and a change renders only what reads the name and `useTheme()`
  under the provider: no styled component, whose view is the default's.
- Without the generic any string is taken; the provider checks it at run time.

## Decisions

- **Not in the server build.** A hook, as `useMediaQuery`: a server component has no state to read. A server
  component imports a name that does not exist, which the types say.
- **A key, not a context.** See `useSwitchName.md` and the core's `themeSwitch.md`.
