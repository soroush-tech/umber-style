# defaultStyle.server.ts

Build: server (components build: no hook, no context). The client counterpart is `defaultStyle.ts`.

## What it does

`createDefaultStyle()` makes the default styling for server components: `styled`, `StyleSheet`, `useStyle`, `withStyle`, `useStyleValue`, `useCache`,
`useTheme`, `readTheme` (the same function), `withTheme`, `ThemeProvider`, `apply`, `css`, `when`, `whenScheme`,
`themeClass`, `keyframes`, `globalStyles`, `Global`, plus `configure` and `getEngine`. Each forwards to a
style bound on first use.

## Why it exists

The same reason as the client file: a module imports `styled` before the app calls `configure`, and
definitions must bind nothing, so the engine is made on first use. This build has no contexts to claim, so it
is the client file without `ThemeScope`, `useThemeClass`, `ThemeContext`, the prefix claim and the marks of
the browser. `index.server.ts` calls it once through `readSharedState`.

Its `styled`, `keyframes` and `globalStyles` are typed with the theme as `ThemeRefs<Theme>` (#11): what a web style function of the default style sees, as in `createStyle.md`.

## The logic

```mermaid
flowchart TD
  def["styled(...)(...), StyleSheet.create, css, keyframes, globalStyles"] --> record["only record: a stand-in, a deferred sheet or entry"]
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
  dev -->|yes| replace["warn, keep the new options, drop the bound style, version + 1"]
  invoked["first render, useTheme, getEngine()"] --> get["getStyle()"]
  get --> made{"bound?"}
  made -->|no| engine["engine = options.engine or createLazyEngine; setTheme(pickServerTheme(options))"]
  engine --> bind["bindEngine(engine) of createStyle.server"]
  made -->|yes| reuse["the bound style"]
  bind --> reuse
  reuse --> forward["forward the call"]
```

## What stays here

The machinery that the four default styles share (the options and the rule for a second `configure`, the bind on first use, the `version`, the forwarding of each member by name and the deferred `StyleSheet.create` and `css`) is `createDeferredStyle` of the core (`packages/core/src/engine/deferredStyle.ts`), and the engine of the options is `createConfiguredEngine`. This file keeps what only the server components build has: `bindEngine(engine)` of `createStyle.server`, `readTheme` (the same function as `useTheme`), `withTheme` and `withStyle`, the `styled` stand-in (`defaultStyled.ts`) and sheets whose handles hold `null` (`isMerged`).

## The data

`DefaultStyleOptions` (`../types.ts`): engine options, `hasServerStyleElements` (ignored here: this build always
sends style elements), `serverTheme` and `theme`. The theme that `useTheme()`, `withTheme` and the function
styles of server components read is `serverTheme`, else `theme` (its pure alias); when both are given
`serverTheme` wins and a development build warns once (`pickServerTheme` of the core). The options are the
ones the client build reads too: they live in the shared configuration of the core, so one call configures
both builds (`defaultStyle.shared.test.tsx`).

## What it guarantees

- A definition binds nothing, as in the client file (`defaultStyled.ts`, `createDeferredThemedSheet`). The
  handles of a function sheet hold `null` under their enumerable key (`isMerged`), as the bound sheet's do,
  because React serializes the props of a client component.
- `configure` is once for the program, by the same rule and the same shared configuration as the client file,
  and a style of this build that binds before any `configure` makes a later first call throw for every build.
- The theme that server components read is not the one of a `ThemeProvider`: they have no context. The
  providers of the server build send their themes to the browser (`../theme/ThemeProvider.server.ts`).
- No hook or context: `../serverGuard.test.ts` lists this file, and `defaultStyled.ts`, among those the server
  build reaches.

## Decisions

- It shares the machinery of `defaultStyle.ts` through `createDeferredStyle` of the core, and keeps only its adapter.
- `serverTheme` and `theme` are one engine base theme here, and the same one the client build reads.

## Limits

- It does not claim a prefix, so a client-build style of the same prefix makes its own contexts.
- A component selector of a component with no `target` binds the default style when it is read.
