# useSwitchName.ts

## What it does

`useSwitchName({ key, set, controlled })` is what a provider of the set calls to learn the name its switch holds. It
subscribes to the in-memory store of the core (`themeSwitch`) under `key` and registers the switch (names and
storage key, its default name, whether that is `'system'` and whether it can follow the platform) after the first commit,
so `useSwitchTheme` can check a name. It returns the stored name when the set has it, `'system'` while the
switch follows the platform (also chosen under a named default: the provider then asks the platform), else
undefined.

`useDeviceScheme(isFollowing)` beside it gives the platform's color scheme to a provider that follows it, and
renders it again when the scheme changes (`Appearance.addChangeListener`); one that does not follow adds no
listener.

## Why it exists

On the web the same hook reads an attribute that a script wrote. React Native has none, so the store is only
memory: the first render and every later one read the same snapshot, and there is nothing to adopt.

## The logic

```mermaid
flowchart TD
  invoke["useSwitchName"] --> key{"key given?"}
  key -->|no| none["no subscription, undefined"]
  key -->|yes| sub["subscribe to the store under key"]
  sub --> reg["effect: register names, storageKey, isSystem, defaultName and controlled"]
  sub --> read["chosen name (readChosen)"]
  read --> known{"'system', or one of the names of the set?"}
  known -->|yes| name["the name"]
  known -->|no| undef["undefined"]
```

## Decisions

- The key is the page's (`PAGE_SWITCH_KEY`) for the outermost provider and the `switchKey` for a nested one; a
  follower passes no key and holds no switch.
- `controlled` (the `theme` prop) goes into the registration, so `useSwitchTheme` shows the name the provider shows; the effect registers again when it changes.
- A name left in the store by an earlier provider that the set lacks is ignored.
- The provider reads `readChosen`, so with nothing chosen it shows its own default; the default it registers is
  what `useSwitchTheme` reports then (`read`).
- Nothing is written to storage: the store's write to `localStorage` is guarded and a missing one is skipped.
