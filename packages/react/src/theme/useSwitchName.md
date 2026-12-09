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
  mount["after commit"] --> register["register(key, names, storageKey)"]
  register --> adopt{"controlled?"}
  adopt -->|no| take["adopt the attribute of the element, or of <html> for the page"]
  adopt -->|yes| none["nothing is taken"]
  name --> page{"the page's switch and a name?"}
  name2 --> page
  page -->|yes| write["<html> attribute = name, in an effect"]
  page -->|no| own["a nested provider renders its own attribute"]
```

## What it guarantees

- The first render of a hydration agrees with the HTML: the store is read with `undefined` as the server snapshot.
- The page's `<html>` is written only when a name is known: a page that has no script and nothing chosen keeps
  what is there.
- A provider that holds no switch (`key` undefined) subscribes to nothing and registers nothing.

## Decisions

- **The name the script put on the element is taken after the first commit**, not in the render: reading the DOM
  in a render would make the hydration render differ from the server's.
- **A controlled provider ignores the store** and takes nothing from the element. Its `theme` prop is the truth.
- **A namespace import of React**, as `ProviderScope` has: the server build of React has no hooks.

## Limits

- A client-only page (no script ran) restores the stored choice after mount, so it shows the default until then.
