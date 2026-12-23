# useSwitchTheme.ts

## What it does

`useSwitchTheme<Themes>(switchKey?)` returns `[name, setTheme]` for one switch: the page's with no key, a nested
provider's with its `switchKey`. It has the same name and tuple as the web hook. `Themes` only limits the names
that `setTheme` takes (those of `themes` and `'system'`). `useSelectTheme<Themes>(switchKey?)` returns
`[current, setTheme, themes]`, with the names of the switch and `'system'` last when it can follow the
platform, empty until the provider has mounted.

## The logic

```mermaid
flowchart TD
  use["useSwitchTheme(key)"] --> sub["useSyncExternalStore on the store under key"]
  sub --> name["name; until one is chosen 'system' for a system default, else undefined"]
  use --> set["setTheme(name)"]
  set --> store["themeSwitch.set: checks the registered names"]
  store -->|known| change["name kept, listeners told, providers render again"]
  store -->|unknown or no provider| warn["warning in development, ignored"]
```

## Decisions

- The server snapshot is the same as the client one: with no hydration there is nothing to match.
- Under a controlled provider the name is its `theme` prop; `setTheme` keeps the choice in the store, but the shown name stays the prop's.
- The choice lives in memory; the app that wants it kept stores it and passes it as `theme`.
