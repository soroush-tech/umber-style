# defaultStyle.ts

Build: client. The server counterpart is `defaultStyle.server.ts`.

## What it does

`createDefaultStyle()` makes the default styling: `styled`, `StyleSheet`, `useStyle`, `withStyle`, `useStyleValue`, `useTheme`, `withTheme`,
`ThemeProvider`, `ThemeScope`, `useThemeClass`, `ThemeContext`, `apply`, `css`, `when`, `whenScheme`,
`themeClass`, `keyframes`, `globalStyles`, `Global`, plus `configure` and `getEngine`. Each is a thin function
that forwards to a style bound on first use.

## Why it exists

An app imports `styled` from the package before it can call `configure`, and a bundler (Turbopack, Vike's
prerender) may load every component module before the module that holds the app's theme. So nothing that a
module does at its top level may make the engine: a definition only records. This file keeps the options
(`configuration`), makes the engine and binds it on the first render, theme read or `getEngine()`, and
decides what a second `configure` does. `index.ts` calls it once through `readSharedState`.

## The logic

```mermaid
flowchart TD
  start["createDefaultStyle()"] --> contexts["contexts and the prefix style made at once; claimPrefixStyle: prefix read on demand"]
  def["styled(...)(...), StyleSheet.create, css, keyframes, globalStyles, withTheme, withStyle"] --> record["only record: a stand-in, a deferred sheet or entry"]
  conf["configure(options)"] --> first{"configured before?"}
  first -->|no| used{"bound already?"}
  used -->|yes| throwUsed["throw: configure must be called before the default style is used"]
  used -->|no| keep["keep the options"]
  first -->|yes| same{"same options by value?"}
  same -->|yes| noop["nothing"]
  same -->|no| dev{"development?"}
  dev -->|no| throwTwice["throw: configure was already called."]
  dev -->|yes| replace["warn, keep the new options, drop the bound style, version + 1"]
  render["first render, theme read, getEngine()"] --> get["getStyle()"]
  get --> made{"bound?"}
  made -->|no| make["engine = options.engine or createLazyEngine; watchProvidedCaches if never configured, in development; setTheme(theme); learn the marked paths the server sent; bindEngine with the contexts"]
  made -->|yes| reuse["the bound style"]
  make --> reuse
  reuse --> forward["forward the call"]
```

## The data

`DefaultStyleOptions`: engine options, `hasServerStyleElements`, `theme` (the base theme, deprecated) and
`serverTheme`. The client build reads `theme` only: `serverTheme` is what server components read
(`defaultStyle.server.ts`), and a page's theme is the one its outermost `ThemeProvider` gives. The prefix the
style will have is, in order: the bound cache's, the given engine's cache, `cache` option, `prefix` option,
else `'css'`.

`prefixStyle` is the object that `claimPrefixStyle` hands to `ProviderScope.tsx`: the contexts, the marked
paths that providers of the server build sent (`marks`), and the `holder`, which reads the bound engine and,
before it exists, the options.

## What it guarantees

- A definition binds nothing. `styled(...)(...)` returns a stand-in function component
  (`defaultStyled.ts`) that makes the real component on its first render; its statics (`_styles`, `_tag`,
  `_shouldForwardProp`, `_target`) are getters that make it when read, and its `toString` is the selector
  of its `target` with no engine. Reading `styled.div` alone binds nothing either.
- `StyleSheet.create` binds nothing: an object sheet is deferred (`createDeferredRecord`), a function sheet
  is a stand-in with its handles (`createDeferredThemedSheet`), so `sheet.card` can be read at module
  level. A `css()` entry is deferred; `keyframes` and `globalStyles` need no engine and are the core's.
  `withTheme` and `withStyle` bind in the render of the wrapper.
- What does bind when called: `getEngine()`, `useTheme`, `useStyle`, `ThemeProvider` and the other
  components in their render, and `apply`, `when`, `whenScheme` and `themeClass`, which return a value that
  names the engine's classes.
- `configure` is once: the first call after the style is bound throws
  (`'configure must be called before the default style is used.'`); a second call with the same options by
  value (`isSameConfiguration` of the core: functions by source text, a cache by its key) does nothing;
  other options throw `'configure was already called.'` unless this is a development build, where they
  replace the first ones with one warning and the style is bound again: the stand-ins are made again for
  the new engine (`version`), so a hot reload of the theme module applies. A `NODE_ENV` that is neither
  `development` nor `production` (`test`) throws.
- The contexts exist before the engine, so `ThemeContext` can be exported, and a server-build provider of the
  claimed prefix may render before the style is first used.
- The marked paths that providers of the server build sent are learned by the engine when it is made
  (`prefixStyle.marks`) and, once bound, as they come (`holder.learnMarks`).
- In development, a style that `configure` was never called on warns once when a component of it renders
  under a `CacheProvider` whose cache has another prefix (`watchProvidedCaches.ts`; the test for
  development is written out in front of `isDevelopment()`, as `devChecks.md` of the core says, so that a
  production bundle leaves the watch out): the sign of a `configure` call that did not run. It changes
  nothing else.

## Decisions

- `claimPrefixStyle` gets a `holder` whose `givenTheme` reads the bound engine, else the pending theme, else the
  pending engine's, so the browser part of a server provider merges over the right base theme. Its
  `tokenOptions` reads the bound engine's, else the pending engine's, else the pending options, which say
  which values of a crossed theme are raw (`crossedTheme.md`).
- A stand-in over a bound-on-first-render real component, not a wrapper element: the stand-in calls the real
  function in its own render, so the tree has no extra level and the hooks of the real component are the
  stand-in's. Rejected: binding at definition and throwing a clearer error later, which is what failed a
  Next.js build.
- `serverTheme` is not read by the client build. Rejected: reading it as the base theme here too, which
  would make one option two things and let a server-only theme reach the browser's `useTheme()`.

## Limits

- A component selector of a component with no `target` (`${Card}:hover &`, a key) needs the class of the
  real component, so reading it binds the default style: give the component a `target`.
- Code that reads `Card._tag` or the other statics at module level binds too.
- The marks that reach the engine after it read its base theme change the tokens of themes read later;
  the tokens already made are made again (`Engine.learnMarks`), the views already given are not.
