# defaultStyle.ts

Build: client. The server counterpart is `defaultStyle.server.ts`.

## What it does

`createDefaultStyle()` makes the default styling: `styled`, `StyleSheet`, `useStyle`, `withStyle`, `useStyleValue`, `useCache`, `useTheme`, `withTheme`,
`ThemeProvider`, `ThemeScope`, `useThemeClass`, `ThemeContext`, `apply`, `css`, `when`, `whenScheme`,
`themeClass`, `keyframes`, `globalStyles`, `Global`, plus `configure` and `getEngine`. Each is a thin function
that forwards to a style bound on first use.

## Why it exists

An app imports `styled` from the package before it can call `configure`, and a bundler (Turbopack, Vike's
prerender) may load every component module before the module that holds the app's theme. So nothing that a
module does at its top level may make the engine: a definition only records. This file makes the engine and
binds it on the first render, theme read or `getEngine()`, from the options that `configure` gave. The
options and the rule for a second `configure` are not this file's: they are the program's, in the registry
(`packages/core/src/engine/configuration.ts` of the core), so the one call of an app configures this build, the server components
build and the other bindings alike. `index.ts` calls it once through `readSharedState`.

Its `styled`, `keyframes` and `globalStyles` are typed with the theme as `ThemeRefs<Theme>` (#11): what a web style function of the default style sees, as in `createStyle.md`.

## The logic

```mermaid
flowchart TD
  start["createDefaultStyle()"] --> contexts["contexts and the prefix style made at once; claimPrefixStyle: prefix read on demand"]
  def["styled(...)(...), StyleSheet.create, css, keyframes, globalStyles, withTheme, withStyle"] --> record["only record: a stand-in, a deferred sheet or entry"]
  conf["configure(options): the shared configuration of the core"] --> first{"configured before, by any style?"}
  first -->|no| used{"any default style bound already?"}
  used -->|yes| throwUsed["throw: configure must be called before the default style is used"]
  used -->|no| keep["keep the options"]
  first -->|yes| compared{"development or test?"}
  compared -->|no| noop["nothing: the first call wins"]
  compared -->|yes| same{"same options by value?"}
  same -->|yes| noop
  same -->|no| dev{"development?"}
  dev -->|no| throwTwice["throw (test): configure was already called."]
  dev -->|yes| replace["warn, keep the new options, drop every bound style, version + 1"]
  render["first render, theme read, getEngine()"] --> get["getStyle()"]
  get --> made{"bound?"}
  made -->|no| make["engine = options.engine or createLazyEngine; watchProvidedCaches if never configured, in development; setTheme(serverTheme ?? theme); bindEngine with the contexts"]
  made -->|yes| reuse["the bound style"]
  make --> reuse
  reuse --> forward["forward the call"]
```

## What stays here

The machinery that the four default styles share (the options and the rule for a second `configure`, the bind on first use, the `version`, the forwarding of each member by name and the deferred `StyleSheet.create` and `css`) is `createDeferredStyle` of the core (`packages/core/src/engine/deferredStyle.ts`), and the engine of the options is `createConfiguredEngine`. This file keeps what only the client build has: the theme contexts, made before the engine; the claim of the prefix and the holder of the base theme for the providers of the server build; the watch of the caches that a style never configured warns with, in development; `bindEngine(engine, options, contexts)`; `withTheme` and `withStyle`; and the `styled` stand-in (`defaultStyled.ts`).

## The data

`DefaultStyleOptions`: engine options, `hasServerStyleElements`, `serverTheme` and `theme`, its deprecated
alias. `serverTheme` is the theme of anything with no provider above it, and this build reads it
(`pickServerTheme`: `serverTheme`, else `theme`): it is the engine's base theme (`getEngine().givenTheme`),
what `useTheme()` returns with no provider, and the base the browser part of a server provider merges over.
A provider above gives its own theme to what is below it. The prefix the
style will have is, in order: the bound cache's, the given engine's cache, `cache` option, `prefix` option,
else `'css'`.

`prefixStyle` is the object that `claimPrefixStyle` hands to `../theme/ProviderScope.tsx`: the contexts and the
`holder`, which reads the bound engine and, before it exists, the options.

## What it guarantees

- A definition binds nothing. `styled(...)(...)` returns a stand-in function component
  (`defaultStyled.ts`) that makes the real component on its first render; its statics (`_styles`, `_tag`,
  `_shouldForwardProp`, `_target`) are getters that give what the definition was given and make nothing, and
  its `toString` is the selector of its `target` with no engine. Reading `styled.div` alone binds nothing either.
- `StyleSheet.create` binds nothing: an object sheet is deferred (`createDeferredRecord`), a function sheet
  is a stand-in with its handles (`createDeferredThemedSheet`), both made by `createSheet` of `createDeferredStyle`, so `sheet.card` can be read at module
  level. A `css()` entry is deferred; `keyframes` and `globalStyles` need no engine and are the core's.
  `withTheme` and `withStyle` bind in the render of the wrapper.
- What does bind when called: `getEngine()`, `useTheme`, `useStyle`, `ThemeProvider` and the other
  components in their render, and `apply`, `when`, `whenScheme` and `themeClass`, which return a value that
  names the engine's classes.
- `configure` is once for the program, and shared: the first call after any default style is bound throws
  (`'configure must be called before the default style is used.'`). A second call is compared only when
  `NODE_ENV` is `development` or `test`: the same options by value (`isSameConfiguration` of the core:
  functions by source text, a cache by its key) do nothing; other options throw
  `'configure was already called.'` in test, and in development they replace the first ones with one
  warning and the style is bound again: the stand-ins are made again for the new engine (`version`), so a
  hot reload of the setup module applies. Anywhere else (production, no `NODE_ENV`, a browser with no
  `process`) the first call wins and a later one does nothing, so the two bundles of one Next.js app
  (`instrumentation.ts` and the root layout) can each call `setup()`. `resetForTests` (the core's
  `/testing` entry, re-exported by `../testing.ts`) unbinds the style the same way and clears the options.
- The contexts exist before the engine, so `ThemeContext` can be exported, and a server-build provider of the
  claimed prefix may render before the style is first used.
- In development, a style that `configure` was never called on warns once when a component of it renders
  under a `CacheProvider` whose cache has another prefix (`../cache/watchProvidedCaches.ts`; the test for
  development is written out in front of `isDevelopment()`, as `packages/core/src/dev/devChecks.md` of the core says, so that a
  production bundle leaves the watch out): the sign of a `configure` call that did not run. It changes
  nothing else.

## Decisions

- `claimPrefixStyle` gets a `holder` whose `givenTheme` reads the bound engine, else the pending
  `serverTheme`, else the pending engine's, so the browser part of a server provider merges over the right base theme. Its
  `tokenOptions` reads the bound engine's, else the pending engine's, else the pending options, which say
  which values of a crossed theme are raw (`../theme/crossedTheme.md`).
- A stand-in over a bound-on-first-render real component, not a wrapper element: the stand-in calls the real
  function in its own render, so the tree has no extra level and the hooks of the real component are the
  stand-in's. Rejected: binding at definition and throwing a clearer error later, which is what failed a
  Next.js build.
- The forwarders are `forward(key)` of the core, which gives back the type of that member of `WebStyle<Theme>`, so no member is cast one by one. A forwarded function is named after its member. The order of two steps of the bind is not the one of before: the engine has its base theme before `watchProvidedCaches` wraps its `withCache`, which nothing reads between the two.
- `serverTheme` is read by the client build too, so that one theme is the theme of anything with no provider,
  on the server and in the browser, and `useTheme()` of a client component with no provider is the one a
  server component reads. Rejected: leaving it to server components, which made the default theme of the
  browser another option than the server's, set in another place.

## Limits

- A component selector of a component with no `target` (`${Card}:hover &`, a key) needs the class of the
  real component, so reading it binds the default style: give the component a `target`.
- The statics are the definition's own, not the real component's: a wrapper that copies them at module level
  leaves `configure` open, and `styled(Wrapper)` over it too.
