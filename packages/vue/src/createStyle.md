# createStyle.ts

## What it does

`bindEngine(engine)` builds the whole Vue styling of one engine and returns the `Style<T>` object: `engine`,
`cache`, `styled`, `StyleSheet`, `useStyle`, `useStyleValue` (`useStyleValue.ts`), `useCache` (`useCache.ts`), `apply`, `css`, `ThemeProvider`, `ThemeScope`, `useTheme`,
`useThemeClass`, `themeClass`, `when`, `whenScheme`, `keyframes`, `globalStyles` and `Global`.
`createStyle(theme, options)` makes an engine (or takes `options.engine`) and binds it.

## Why it exists

The default style (`defaultStyle.ts`) and an app's own style must be the same code. The engine knows no
framework, so this file connects it to Vue's injection and reactivity: the keys, the theme view, the cache
provider. It is a wiring file: most members are members of the engine, or of the files it calls
(`styled.ts`, `ThemeProvider.ts`, `Global.ts`). Importers: `defaultStyle.ts` (`bindEngine`) and `index.ts`.

`styled`, `keyframes`, `globalStyles` and `Global` are cast to the `Style<T>` types, which read the theme as `ThemeRefs<T>` (the references a web style function sees) where the engine's own are typed over `T`: a cast, because it is the same function (#11).

## The logic

```mermaid
flowchart TD
  cs["createStyle(theme, options)"] --> eng{"options.engine?"}
  eng -->|"yes"| use["use it"]
  eng -->|"no"| mk["createEngine(theme, options): createStyleEngine of the core"]
  use --> gt{"engine has a given theme?"}
  mk --> gt
  gt -->|"no"| st["engine.setTheme(theme)"]
  gt -->|"yes"| bind["bindEngine(engine)"]
  st --> bind
  bind --> keys["createThemeKeys, ThemeScope, useThemeClass"]
  utheme["useTheme()"] --> prov{"a provider above?"}
  prov -->|"yes"| held["its ref, held at the server's theme in a component that hydrates late (hydratedTheme.md)"]
  prov -->|"no"| own["computed(readOwnTheme)"]
  ustyle["useStyle(sheet)"] --> th{"themed sheet?"}
  th -->|"yes"| res["sheet.resolve(theme view)"]
  th -->|"no"| ent["the sheet is its own entries"]
  res --> cp{"CacheProvider above?"}
  ent --> cp
  cp -->|"yes"| adopt["engine over that cache: adoptSheet(entries)"]
  cp -->|"no"| ret["entries as they are"]
  create["StyleSheet.create"] --> fnQ{"a function of the theme?"}
  fnQ -->|"no"| objEntries["the entries of the object"]
  fnQ -->|"yes"| handles["createThemedSheet, isMerged: readEntry = useStyle(sheet)[key]"]
  app["apply(...entries)"] --> reject["a handle: TypeError of apply()"]
  reject --> cache["cache of the entries, else the engine's"]
  cache --> cls["class string, or undefined when empty"]
```

## The data

`readOwnTheme` is the theme where no provider is above: the base theme given on purpose, else the empty
theme (`readThemeOrEmpty` of the core), never one that a provider gave the engine. `useThemeView(cache?)` returns the injected view of the
nearest provider; under a cache provider it builds a view of the engine over that cache from the injected real
theme.

## What it guarantees

- `useTheme()` returns a `ComputedRef` of the injected theme, or of the base theme with no provider. In a
  component that hydrates under a switch it is a computed ref of its own: the server's theme until the
  component is mounted, then the injected one.
- An object sheet is returned by `useStyle` unchanged; a function sheet is resolved against the nearest
  provider's view. Both must be called in `setup`.
- Under a `CacheProvider`, entries are adopted into the engine over its cache, so what uses them writes there.
- `apply` makes its class in the cache of the entries (`findEntryCache`), so a class made under a cache
  provider is made in that cache.
- A sheet made from a function returns a handle for each name (`packages/core/src/sheet/themedEntry.md`); the style attribute of a
  styled component resolves it with this file's `useStyle(sheet)[key]` in its render, so it gives the class
  and the rules of `useStyle(sheet).card` under the same provider. Its key holds `null` (`isMerged`), because
  Vue merges the objects of a list into one: `flattenStyle` finds the handle again by its id.
- `apply` given a handle throws the `TypeError` of `apply()`.
- `css` makes a sheet entry from the engine's own cache; `themeClass`, `when`, `whenScheme`, `keyframes` are
  the engine's, and `globalStyles` the core's.

## Decisions

- `createStyle` sets the theme on the engine only when the engine has none given, so an engine passed in
  with its own base theme is kept.
- `create` is `createSheetCreator` of the core (`packages/core/src/engine/styleParts.ts`): the engine's `createSheet`,
  a function sheet wrapped by `createThemedSheet` with `isMerged`; it is given the type of `Style<T>['StyleSheet']['create']`,
  which has the overloads. `useStyle` is a constant of the closure, so that `create` can give it to the handles.
  `apply` is `applyEntries` of the core, with the attribute `class`.
