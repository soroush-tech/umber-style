# themeSwitch.ts

## What it does

The client-side store of the chosen theme name of every switch: `createThemeSwitchStore()` makes one,
`themeSwitch` is the one every copy of the packages shares (under the key `core.theme-switch@3`), and
`PAGE_SWITCH_KEY` (`''`) is the key of the switch of the page. A switch is one `themes` set that a person
chooses a name of: the page's (the outermost provider, whose attribute is on `<html>`) or a nested provider's
that was given a `switchKey`. `readSwitchKey(hasSwitch, isPage, switchKey)` names the key a provider holds (the page's, its own, or none),
so that the bindings do not each spell the same nested choice. The bindings read the store with `useSyncExternalStore` (React), a reactive ref
(Vue) or the same hook with no attribute (React Native); `useSwitchTheme(key)` and `useSelectTheme(key)` are their view of it.

## Why it exists

Every binding needs the same rules for the same switch, and the choice has to outlive a provider and be seen
by components that are not under it (a button in a header that switches the page). One framework-free store
in the core holds the names, the registrations that say which names a key accepts, the listeners and the
write to `localStorage`, so that the bindings are thin hooks over it and cannot drift.

## The logic

```mermaid
flowchart TD
  mount["a provider mounts"] --> register["register(key, names, storageKey, controlled?, isSystem?, canFollow?, defaultName?)"]
  register --> shown{"what read(), readChosen() or readNames() gives changed?"}
  shown -->|yes| tell["tell the listeners"]
  register --> adopt["adopt(key, element, attribute): the stored name or 'system', else, with a named default, the element's attribute unless it holds a default"]
  adopt --> known{"a name of the key?"}
  known -->|no| keep["nothing changes"]
  known -->|yes| assign["remember it, tell the listeners"]
  invoke["setTheme(name) in a component"] --> reg{"a provider holds the key?"}
  reg -->|no| warnKey["warn in development, ignore"]
  reg -->|yes| system{"'system', and the switch follows the device?"}
  system -->|yes| which{"system default?"}
  which -->|yes| forget["remove the stored name in a try"]
  which -->|no| store
  forget --> assign
  system -->|no| okName{"name is one of its names?"}
  okName -->|no| warnName["warn in development, ignore"]
  okName -->|yes| store["write localStorage in a try"]
  store --> assign
  tell --> render
  assign --> told["not controlled: tellChoice(storageKey, name); 'system' under a system default is none"]
  adopt --> told
  assign --> render["listeners read: the provider writes the attribute; for 'system' under a system default it removes it"]
```

## What it guarantees

- **`readChosen` is what a provider shows by the switch.** The controlled name of the provider that holds the key (its `theme` prop,
  given in the registration), else the chosen one. `register` and the call it returns tell the listeners when
  that name, or the list of `readNames`, changes, so a hook that read before the provider registered, or after
  its prop changed, follows. `set` under a controlled provider still stores the choice and tells the listeners,
  but `read` and `readChosen` keep returning the controlled name; when the provider stops being controlled, they give the
  chosen one.
- **A switch can follow the device** when its provider does (`canFollow`: `system` or a `'system'` default):
  `readNames` lists `'system'` after its names and `setTheme('system')` is taken. With a `'system'` default
  (`isSystem`) it reads `'system'` while nothing is chosen, and going back removes the stored name. With a named
  default `'system'` is a choice like a name: stored, and written as the attribute, which the CSS follows.
  Either way it is remembered, so a blocked storage keeps it for the page. A remembered `'system'` under a
  switch that cannot follow reads as nothing.
- **Nothing is chosen until something is.** `readChosen` is undefined under a named default with no choice, and each
  provider then shows its own default. `read`, what the hooks report, gives the default name of the registration there
  (`defaultName`), undefined only before a provider registers. The default is never stored or remembered, so a changed
  `defaultTheme` is followed. A server render, and
  the render of a hydration, read `undefined` (the bindings pass it as the server snapshot), so the markup is the
  one the server sent; the stored choice comes in with `adopt`, after the first commit.
- **`readNames` gives the same array** until the key is registered again, as a `useSyncExternalStore` snapshot
  must.
- **A name is checked against the provider that holds the key.** An unknown key or name is a warning in
  development and is ignored in production; nothing is stored, nothing is told.
- **A blocked or missing `localStorage` never throws.** The choice stays in memory for the page.
- **The plugins are told what is stored** (`choiceListeners.ts`), after each `set` and at each `adopt`, that is at
  each mount of a provider with a switch: the name, or none where nothing is chosen. So a plugin that mirrors the
  choice (a cookie) is also brought up to date by a page that only loads. At a mount the name is the one `adopt`
  finds (the stored one, else a chosen one in the attribute), also when it is taken already; what only the
  memory of the page holds (a blocked storage) is not told there, as a reload would not have it. A controlled
  switch tells nothing.
- **`adopt` stores nothing.** It takes the stored name (read from `localStorage` in a try, so a page with no script restores its choice after mount), else, only for a switch with a named default, the attribute of the element; it writes nothing back. Under a system default an attribute is not a choice.
- **An attribute that holds a default is no choice.** `adopt` skips an attribute that holds a default name the key was
  ever registered with: a script or a provider wrote it unchosen. Taken as a choice it would outlive a change of
  `defaultTheme`, which registers the switch again while `<html>` still holds the old default.
- **A later registration of a key wins**, and the earlier one's take-back does not remove it.
- **The store outlives its providers.** A provider that mounts again starts from the name the store holds.
  `clear()` is for tests (`resetForTests` calls it).

## Decisions

- **Two reads, not one.** Two providers may hold one key with different defaults (two roots of one page): each
  must go on showing its own, so the default of the registration reaches the hooks (`read`) and never a provider
  (`readChosen`).
- **One store, not a context.** A button outside the provider can switch it, and a provider needs no state of
  its own. Rejected: a setter in context (only the subtree could use it).
- **The key is a string chosen by the app, unrelated to the theme names.** Rejected: finding the provider by
  its names (two panels have the same names).
- **Registration is by the provider's effect, not its render**, so a render that is thrown away registers
  nothing, and a server render registers nothing.
- **The storage is read once, after mount, by `adopt`.** The pre-hydration script avoids the flash; without it
  (client-only) the default shows until mount.

## Limits

- Two providers with the same key: the last one to register holds it, and development warns once for the key. Each
  shows its own default, and `read` gives that of the last one.
- The storage event of another tab is not followed.
