# styleParts.ts

## What it does

The small pieces that the web bindings assemble a style from over an engine, each written once:

- `insertGlobalSets(engine, sets)` writes the sets of global rules of a `Global` into the cache, in order, as
  rules that a component rendered, and returns the function that releases them all.
- `createStyleEngine(theme, options)` is the engine of `createStyle(theme, options)`: the one in the options,
  else a new one; either way it has `theme` as its base theme when it has none.
- `createSheetCreator(engine, useStyle, isMerged?)` is `StyleSheet.create` of a style: an object sheet is the
  engine's entries, a function of the theme is a sheet whose handles read their entry through `useStyle`.
- `applyEntries(engine, entries, attribute)` is `apply(...entries)`: the class of the entries, in the
  attribute of the binding (`className` or `class`).
- `createScopeClassName(engine, given, nested, colorScheme, className?)` is the class string of the wrapper
  of a nested theme provider.

## Why it exists

`packages/react/src/global/Global.ts` and `packages/vue/src/Global.ts` held `insertSets`, character for
character. `createStyle` of React, of the React server build and of Vue each made the engine the same way and
wrote the same `create` and `apply`. The providers of React and Vue named the classes of a wrapper by the
same three lines. A fix to one of them had to be made in each binding; here it is made once.

## The logic

```mermaid
flowchart TD
  sets["insertGlobalSets(engine, sets)"] --> each["engine.cache.insertGlobal(set, rendered) for each set"]
  each --> rel["one function that releases them all"]
  mk["createStyleEngine(theme, options)"] --> given{"options.engine?"}
  given -->|yes| eng["that engine"]
  given -->|no| new["createEngine(theme, options)"]
  eng --> base{"engine.givenTheme?"}
  new --> base
  base -->|none| set["engine.setTheme(theme)"]
  create["createSheetCreator(...)(styles)"] --> fn{"a function of the theme?"}
  fn -->|no| plain["engine.createSheet(styles)"]
  fn -->|yes| handles["createThemedSheet: a handle reads useStyle(sheet)[key]"]
  apply["applyEntries(engine, entries, attribute)"] --> rej["a handle of a themed sheet throws"]
  rej --> cache["the cache of the entries, else the engine's"]
  cache --> css["cache.css(...entries) or undefined"]
  scope["createScopeClassName"] --> names["own theme class, merged theme class unless the first holds it, scope class, className"]
```

## What it guarantees

- `insertGlobalSets` releases nothing it did not write, and releases every set it wrote; the cache counts the
  rules of each set, so two components with equal styles share them.
- `createStyleEngine` never replaces the base theme of an engine that has one.
- `applyEntries` makes the class in the cache of the entries (under a cache provider, that cache's), so what
  uses them writes there; a handle of a sheet made from a function of the theme throws a `TypeError`.
- `createScopeClassName` leaves the merged theme class out when the class of the given theme already starts
  with it.

## Decisions

- `createSheetCreator` returns one function that is typed loosely; the binding gives it the type of its own
  `StyleSheet.create`, which has the overloads of its API.
- The React server build keeps its own `apply` (`engine.css(...)`, no entry cache): a server render has no
  cache provider.
- `ThemeScopeValue` (React and Vue) and `MediaQueryOptions` (React Native and the umbrella), types that the
  bindings declared each for itself, are in `engineTypes.ts`. The React binding keeps its own
  `MediaQueryOptions`: the declarations of its server entry reach that file, and a core type that a
  declaration names has to be exported by the entry (`scripts/public-types.mjs`), which would add a name to
  the public API of the server build.

## Limits

- Only the web bindings use it: React Native has no engine, so no `apply` or `StyleSheet.create` of this
  kind.
