# themeSwitch.ts

## What it does

The client-side store of the chosen theme name of every switch: `createThemeSwitchStore()` makes one,
`themeSwitch` is the one every copy of the packages shares (under the key `core.theme-switch@1`), and
`PAGE_SWITCH_KEY` (`''`) is the key of the switch of the page. A switch is one `themes` set that a person
chooses a name of: the page's (the outermost provider, whose attribute is on `<html>`) or a nested provider's
that was given a `switchKey`. `readSwitchKey(hasSwitch, isPage, switchKey)` names the key a provider holds (the page's, its own, or none),
so that the bindings do not each spell the same nested choice. The bindings read the store with `useSyncExternalStore` (React), a reactive ref
(Vue) or the same hook with no attribute (React Native); `useSwitchTheme(key)` is their view of it.

## Why it exists

Every binding needs the same rules for the same switch, and the choice has to outlive a provider and be seen
by components that are not under it (a button in a header that switches the page). One framework-free store
in the core holds the names, the registrations that say which names a key accepts, the listeners and the
write to `localStorage`, so that the bindings are thin hooks over it and cannot drift.

## The logic

```mermaid
flowchart TD
  mount["a provider mounts"] --> register["register(key, names, storageKey, controlled?)"]
  register --> shown{"the name read() gives changed?"}
  shown -->|yes| tell["tell the listeners"]
  register --> adopt["adopt(key, element, attribute): the stored name, else the one the script put there"]
  adopt --> known{"a name of the key?"}
  known -->|no| keep["nothing changes"]
  known -->|yes| assign["remember it, tell the listeners"]
  invoke["setTheme(name) in a component"] --> reg{"a provider holds the key?"}
  reg -->|no| warnKey["warn in development, ignore"]
  reg -->|yes| okName{"name is one of its names?"}
  okName -->|no| warnName["warn in development, ignore"]
  okName -->|yes| store["write localStorage in a try"]
  store --> assign
  tell --> render
  assign --> render["listeners read the name: the provider writes the attribute"]
```

## What it guarantees

- **`read` is what the switch shows.** The controlled name of the provider that holds the key (its `theme` prop,
  given in the registration), else the chosen one. `register` and the call it returns tell the listeners when
  that name changes, so a hook that read before the provider registered, or after its prop changed, follows.
  `set` under a controlled provider still stores the choice and tells the listeners, but `read` keeps
  returning the controlled name; when the provider stops being controlled, `read` gives the chosen one.
- **Nothing is chosen until something is.** `read` is undefined at first. A server render, and the render of a
  hydration, read `undefined` (the bindings pass it as the server snapshot), so the markup is the one the server
  sent; the name the pre-hydration script put on the element comes in with `adopt`, after the first commit.
- **A name is checked against the provider that holds the key.** An unknown key or name is a warning in
  development and is ignored in production; nothing is stored, nothing is told.
- **A blocked or missing `localStorage` never throws.** The choice stays in memory for the page.
- **`adopt` stores nothing.** It takes the stored name (read from `localStorage` in a try, so a page with no script restores its choice after mount), else the attribute the script wrote; it writes nothing back.
- **A later registration of a key wins**, and the earlier one's take-back does not remove it.
- **The store outlives its providers.** A provider that mounts again starts from the name the store holds.
  `clear()` is for tests (`resetForTests` calls it).

## Decisions

- **One store, not a context.** A button outside the provider can switch it, and a provider needs no state of
  its own. Rejected: a setter in context (only the subtree could use it).
- **The key is a string chosen by the app, unrelated to the theme names.** Rejected: finding the provider by
  its names (two panels have the same names).
- **Registration is by the provider's effect, not its render**, so a render that is thrown away registers
  nothing, and a server render registers nothing.
- **The storage is read once, after mount, by `adopt`.** The pre-hydration script avoids the flash; without it
  (client-only) the default shows until mount.

## Limits

- Two providers with the same key: the last one to register holds it, and development warns once for the key.
- The storage event of another tab is not followed.
