# useSwitchTheme.ts

## What it does

`useSwitchTheme(switchKey?)` is the composable of the switch of a theme set: it returns `[name, setTheme]`, with
`name` a ref of the chosen name and `setTheme(name)` choosing another. With a `switchKey` it reaches the nested
provider that was given that key; with none, the switch of the page (the outermost provider that has `themes`).
It has the same name and tuple as the hook of the React binding; the name is a ref here.

`useSelectTheme(switchKey?)` returns `[current, setTheme, themes]`: the same, and a ref of the names of the
switch (`store.readNames`: its theme names, and `'system'` last when it can follow the device), for a picker.

## Why it exists

A switch is a small store in the core (`themeSwitch`), keyed by switch key, so that the reader, the setter and the
provider need not be in one tree. The binding adapts it to Vue: a ref that follows the store, and the setter.

## The logic

```mermaid
flowchart TD
  hook["useSwitchTheme(key)"] --> ref["name: ref, injectGivenName(key)"]
  hook --> mounted["onMounted"]
  mounted --> read["name = store.read(key)"]
  mounted --> sub["subscribe: name = store.read(key) on each change"]
  sub --> off["onBeforeUnmount: unsubscribe"]
  hook --> set["setTheme(next) = store.set(key, next)"]
  set --> known{"a provider holds the key, and next is one of its names?"}
  known -->|yes| save["remember it, write localStorage when it can, tell the listeners"]
  known -->|no| warn["warning in development, ignored"]
  save --> prov["the provider's watcher or render writes the attribute, or removes it for 'system'"]
  select["useSelectTheme(key)"] --> hook
  select --> list["themes: ref, filled and followed from onMounted"]
```

## What it guarantees

- The ref is `undefined` on a server and until the component is mounted, or, with `choices` on the provider of
  the switch above, the choice of the request (`themeChoices.md`), so a server render and the first client
  render agree; after mount it holds the stored choice, else the default's name (`'system'` while the switch
  follows the device).
- `setTheme` changes the store, `localStorage` and the attribute, and no styled component renders again: they read
  the view of the default theme, which does not change with the name.
- Under a controlled provider the ref is its `theme` prop, and follows it when it changes; `setTheme`
  stores the choice, but the shown name stays the prop's.
- `Themes` (`useSwitchTheme<typeof themes>(key)`) is type only: it limits the names `setTheme` takes.

## Decisions

- The store is read in `onMounted`, not in `setup`: reading it there would make the first client render differ
  from the server's.
- The tuple is not reactive as a whole; only `name` is.

## Limits

- Call it in `setup`: it registers lifecycle hooks.
- A name in the store is not checked again against a provider that was replaced by one with other names.
