# engineChecks.ts

## What it does

The development checks of an engine. `createEngineChecks(options, cache, readTokens)` decides whether they
are on (the option, else those of the cache, or a development build), makes the warner, and the guard of the
theme that a function of app code gets: with the checks, the reference guard of `../dev/referenceKeys.ts` (a write at
any level throws, a read with a token reference as the key warns); without them the theme itself, and no
wrapper is made. With the checks, the options that only a cache takes (`CACHE_OPTIONS`) given together with a
`cache` are warned about at once (`warnIgnoredOptions`), and `hasStyleMemo` with them only for a cache that
has no `setStyleMemo` to take it.
`warnMissingPaths` and `warnThemeModes` tell about paths and `$modes` entries a theme does not have.
`checkStyleResult` checks what a style function returned.

## Why it exists

Every function of app code that the engine calls is given a guarded theme, and every message must be said
once and in the same words. They are one concern, apart from the engine that uses them, and nothing here
runs without the checks.

## The logic

```mermaid
flowchart TD
  fnKind{"which function?"} -->|"a style function of a component"| argNode["resolveAll (engineStyler.ts): one argument per render: { ...props, theme: guarded view }"]
  argNode --> checksQ{"development checks?"}
  checksQ -->|yes| frozen["Object.freeze; each call is callCheckedStyle naming the component; checkStyleResult on the result"]
  checksQ -->|no| plainCall["each function called with the argument as it is"]
  fnKind -->|"a function of global styles"| globalNode["resolveGlobal: guarded theme or refs, label Global"]
  fnKind -->|"a function of keyframes"| kfNode["the cache's keyframes theme: refs guarded with the checks, label keyframes name"]
  fnKind -->|"a function sheet"| sheetNode["createThemedSheet: guarded view or refs, label StyleSheet"]
  fnKind -->|"a provider function, in a binding"| provNode["guardTheme(outer, 'ThemeProvider'), through resolveThemeInput"]
```

## The data

`warnedResults`: the messages `checkStyleResult` already warned about, a module-level set shared by every
engine.

## What it guarantees

- With the checks on, a write into the argument or into the theme, from any function of app code the engine
  calls, throws a `TypeError` that names the component (or `Global`, `keyframes <name>`, `StyleSheet`,
  `ThemeProvider`) and, for the theme, the path.
- With the checks off, a style function gets the view itself and no wrapper is made.
- `checkStyleResult` warns once for each message about each part of a result that is not a style (a number,
  `true`, a function) and returns the result with each of those in place of `undefined`; a string stays,
  because the cache takes it as a class name.

## Decisions

- Warning about unmatched `modes`, `registered` and `alwaysDeclare` paths happens when the tokens are made
  (`createEngine.ts`), with checks on. So does the check of the `$modes` of the base theme (`warnThemeModes`):
  a path that names no key of the theme, and an entry that is no mode (said once for each message, and the
  entry is ignored); `createThemeView` makes it for each other theme it makes a view of (a theme a provider
  merged).
- With checks on, the tokens are made with `reportMark` too: a mark (`val()` and the others) found in a theme
  that did not go through `defineTheme` is ignored, and warned about once for each path (`mark:<path>`),
  naming the path (or the theme, for the root) and saying to call `defineTheme` or to give the path its mode
  in `$modes`.
- With checks on, the tokens are made with `reportKeyword`: a token declared with a CSS-wide keyword as its
  value and a mode asked for it (`variable` or `fallback`, by `$modes` or `modes`) is warned about once for
  each path (the warner keys it `keyword:<path>`), naming the path, the keyword and the variable, and saying
  that it is written as itself. A keyword with no mode asked is written as itself with no warning. The tokens
  of a family are made once for each prefix, so the first engine of that prefix tells.

- `createTokenReports(isChecked, warn)` makes the three reports the tokens are made with (`keyword`, `mark`
  and `bare`; all `undefined` without the checks), so that `createEngine.ts` holds none of their text.
  `bare` (#222) is told about a bare number under a length key (not `0`, which is the same with or without
  `px`) or under a time key, and says that `lengthKeys` or `timeKeys`, which is going away in 1.0, gives it
  its unit, and what to write instead (`px(4)`, `ms(150)`). A path is written as code does (`space[1]`). The
  warner keys it `bare:<path>`.
- `warnDeprecatedKeys(options, warn)` says once for each options object (a `WeakSet`: the engines that a
  cache provider makes for each render share their options) that `lengthKeys` or `timeKeys` is given and
  that both go in 1.0. Both options keep working. A string such as `'4px'` and the helpers never warn.

## Limits

- `checkStyleResult` writes its warning with `console.warn` and a module-level set, not through the engine's
  warner, so it does not use the `[prefix]` of `createWarner` the same way (the prefix is added in the message
  by hand) and the set is shared by every engine.
