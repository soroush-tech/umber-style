# defaultStyle.server.ts

Build: server (components build: no hook, no context). The client counterpart is `defaultStyle.ts`.

## What it does

`createDefaultStyle()` makes the default styling for server components: `styled`, `StyleSheet`, `useStyle`, `withStyle`, `useStyleValue`,
`useTheme`, `readTheme` (the same function), `withTheme`, `ThemeProvider`, `apply`, `css`, `when`, `whenScheme`,
`themeClass`, `keyframes`, `globalStyles`, `Global`, plus `configure` and `getEngine`. Each forwards to a
style bound on first use.

## Why it exists

The same reason as the client file: a module imports `styled` before the app calls `configure`, and
definitions must bind nothing, so the engine is made on first use. This build has no contexts to claim, so it
is the client file without `ThemeScope`, `useThemeClass`, `ThemeContext`, the prefix claim and the marks of
the browser. `index.server.ts` calls it once through `readSharedState`.

## The logic

```mermaid
flowchart TD
  def["styled(...)(...), StyleSheet.create, css, keyframes, globalStyles"] --> record["only record: a stand-in, a deferred sheet or entry"]
  conf["configure(options)"] --> first{"configured before?"}
  first -->|no| used{"bound already?"}
  used -->|yes| throwUsed["throw: configure must be called before the default style is used"]
  used -->|no| keep["keep the options"]
  first -->|yes| same{"same options by value?"}
  same -->|yes| noop["nothing"]
  same -->|no| dev{"development?"}
  dev -->|no| throwTwice["throw: configure was already called."]
  dev -->|yes| replace["warn, keep the new options, drop the bound style, version + 1"]
  invoked["first render, useTheme, getEngine()"] --> get["getStyle()"]
  get --> made{"bound?"}
  made -->|no| engine["engine = options.engine or createLazyEngine; setTheme(pickServerTheme(options))"]
  engine --> bind["bindEngine(engine) of createStyle.server"]
  made -->|yes| reuse["the bound style"]
  bind --> reuse
  reuse --> forward["forward the call"]
```

## The data

`DefaultStyleOptions` (`types.ts`): engine options, `hasServerStyleElements` (ignored here: this build always
sends style elements), `serverTheme` and `theme`. The theme that `useTheme()`, `withTheme` and the function
styles of server components read is `serverTheme`, else `theme` (its deprecated alias); when both are given
`serverTheme` wins and a development build warns (`pickServerTheme` of the core).

## What it guarantees

- A definition binds nothing, as in the client file (`defaultStyled.ts`, `createDeferredThemedSheet`). The
  handles of a function sheet hold `null` under their enumerable key (`isMerged`), as the bound sheet's do,
  because React serializes the props of a client component.
- `configure` is once, by the same rule as the client file.
- The theme that server components read is not the one of a `ThemeProvider`: they have no context. The
  providers of the server build send their themes to the browser (`ThemeProvider.server.ts`).
- No hook or context: `serverGuard.test.ts` lists this file, and `defaultStyled.ts`, among those the server
  build reaches.

## Decisions

- It repeats the structure of `defaultStyle.ts` instead of sharing it. The code does not record a reason.
- `serverTheme` and `theme` are one engine base theme here: the server build has no other theme to read.

## Limits

- It does not claim a prefix, so a client-build style of the same prefix makes its own contexts.
- A component selector of a component with no `target` binds the default style when it is read.
