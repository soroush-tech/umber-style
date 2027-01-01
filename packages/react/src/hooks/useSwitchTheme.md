# useSwitchTheme.ts

## What it does

`useSwitchTheme<Themes>(switchKey?)` returns `[name, setTheme]` for one switch of the store of the core: the
switch of the page (no key), or that of the nested provider given that `switchKey`. `Themes` is
`typeof themes` and is type only: it limits `setTheme` to the names of `themes` and `'system'`, and types
`name`.

`useSelectTheme<Themes>(switchKey?)` returns `[current, setTheme, themes]`: the same, and the names of the
switch (`store.readNames`: its theme names, and `'system'` last when it can follow the device), for a picker.

## Why it exists

Switching a theme from a button should not need the provider's state or a context: the store holds the name,
the provider follows it, and any component reads or sets it by the key. The hook is the React face of
`themeSwitch` (`@umber-style/core`), with the names the other bindings use.

## The logic

```mermaid
flowchart TD
  use["useSwitchTheme(key)"] --> key["key = switchKey or the page's"]
  key --> read["useSyncExternalStore: store.read(key); on the server useGivenName(key)"]
  key --> setter["setTheme(name) = store.set(key, name)"]
  read --> tuple["[name, setTheme]"]
  setter --> tuple
  setter --> check{"a provider holds the key and the name is one of its names?"}
  check -->|no| warn["warning in development, ignored"]
  check -->|yes| write["localStorage (removed for 'system'), then the listeners: the provider writes or removes the attribute"]
  select["useSelectTheme(key)"] --> use
  select --> list["useSyncExternalStore: store.readNames(key), empty on the server"]
```

## What it guarantees

- `name` is undefined in a server render and in a hydration render, unless the provider of the switch above was
  given a choice of the request for it (`../choices/themeChoices.md`); then the stored choice, or `'system'` while
  the switch follows the device; with a named default and nothing chosen it is the default's name (`store.read`).
- `themes` is empty in a server render and in a hydration render (the names are the mounted provider's), and
  is the same array until the provider registers again.
- Under a controlled provider `name` is its `theme` prop (after mount); `setTheme` stores the choice, but the
  shown name stays the prop's.
- `setTheme` keeps its identity for a key, and a change renders only what reads the name and `useTheme()`
  under the provider: no styled component, whose view is the default's.
- Without the generic any string is taken; the provider checks it at run time.

## Decisions

- **A client reference in the server build.** A hook, as `useMediaQuery`: a server component has no state to
  read and cannot call it, but the server build exports it from this `'use client'` module so that the name
  resolves (#200). Its React imports are a namespace import, so a Node load of the server build with no
  bundler does not fail on a hook that the server build of React lacks.
- **A key, not a context.** See `useSwitchName.md` and the core's `themeSwitch.md`.
