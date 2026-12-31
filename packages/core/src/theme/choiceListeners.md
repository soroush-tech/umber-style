# choiceListeners.ts

## What it does

Keeps the plugins of `configure` that take theme choices (`CachePlugin.takeThemeChoice`) and tells them
what a theme switch has stored: `setChoiceTakers(plugins)` keeps them, `tellChoice(storageKey, name)` calls
each.

It also keeps the plugins that give the choices of a render (`CachePlugin.readThemeChoices`):
`hasChoiceReader()` says whether there is one, and `readRenderChoices()` asks them in order for the choices the
page is rendered with; the first answer counts, and what a reader throws is not caught. Their list is another
shared entry (`core.theme-choice-reader@1`).

## Why it exists

The switch store (`themeSwitch.ts`) is what knows of a choice, and `configure` (`../engine/`) is what knows of
the plugins. `theme/` cannot import `engine/`, which imports it, so the configuration pushes the plugins
here. The list is in the state that every copy of the core shares (`core.theme-choice@1`), since the copy
that configures and the copy that made the store may be two.

```mermaid
flowchart LR
  configure["configure() accepts options"] --> set["setChoiceTakers(options.plugins)"]
  reset["resetForTests"] --> empty["setChoiceTakers()"]
  switch["themeSwitch: set, or adopt at mount"] --> tell["tellChoice(storageKey, name)"]
  set --> list["the takers"]
  set --> readers["the readers"]
  ask["a provider, themeAttributes"] --> readers
  empty --> list
  tell --> each{"each taker"}
  list --> each
  each --> taken["takeThemeChoice in a try"]
  taken -->|throws| warn["development: a warning; go on"]
```

## Invariants and decisions

- The list is that of the options `configure` holds: a later call that changes nothing changes no taker, and a
  replacing one (development) replaces them.
- With no taker a switch costs one look at an empty list.
- **A plugin that throws is caught.** The switch is done by then, and a theme must change whatever a plugin
  does. Development warns with the name of the plugin and the error; production says nothing.
- The core writes no cookie and knows nothing of what a taker does, nor where a reader has its choices from.
