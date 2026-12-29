# defaultStyle.ts

## What it does

`createDefaultStyle()` returns the members an app imports from the package root (`configure`, `styled`,
`StyleSheet`, `useStyle`, `useStyleValue`, `withStyle`, `useTheme`, `withTheme`, `ThemeProvider`, `ThemeScope`, `useThemeClass`, `useMediaQuery`,
`ThemeContext`, `apply`, `css`, `when`, `whenScheme`, `themeClass`, `keyframes`, `globalStyles`, `Global`).
Each one forwards to a style that is made on first use. A definition (`styled(Component)(...)`,
`StyleSheet.create`, `css`, `withTheme`, `withStyle`) only records: it makes a stand-in or a deferred
value, so a module can define before `configure` runs.

`DefaultStyleOptions` adds `plugins`, a list of `NativePlugin` (`../types.ts`), to the options of
`createStyle`: `configure` passes them to `bindHolder`.

## Why it exists

An app imports `styled` from the package and calls `configure({ serverTheme, remBase, lengthKeys, animated })` (`theme` is the older name of `serverTheme`), possibly
after other modules already created sheets and styled components. The default style therefore cannot bind a
holder when it is created: it binds on the first real use and, until then, only records `configure`'s
options. `index.ts` is the only caller and pulls the members out of it.

## The logic

```mermaid
flowchart TD
  cfg["configure(options)"] --> first{"configured before?"}
  first -->|"no"| used{"style already made?"}
  used -->|"yes"| err["throws: must be called before the default style is used"]
  used -->|"no"| rec["options recorded"]
  first -->|"yes"| compared{"development or test?"}
  compared -->|"no"| noop["nothing: the first call wins"]
  compared -->|"yes"| same{"same options by value?"}
  same -->|"yes"| noop
  same -->|"no"| dev{"development?"}
  dev -->|"no"| err2["throws (test): configure was already called."]
  dev -->|"yes"| repl["warn, new options, style dropped, version + 1"]
  member["any member called"] --> get["getStyle"]
  get --> made{"bound yet?"}
  made -->|"no"| bind["holder.baseTheme = pickServerTheme(settings); bindHolder(holder, ThemeContext, settings)"]
  made -->|"yes"| fwd["forward to the bound member"]
  bind --> fwd
  styled["styled(Component)(...styles)"] --> stand["a stand-in function: the real component is made on its first render"]
  sheet["StyleSheet.create(object)"] --> defer["deferred record: made on first read"]
  fsheet["StyleSheet.create(function)"] --> d4["a stand-in sheet: handles at once, prepare and resolve make the real one"]
  css["css(...)"] --> defer2["deferred object: made on first use"]
  kf["keyframes, globalStyles"] --> core["core functions, no style needed"]
  mq["useMediaQuery"] --> mm["useMediaMatch with the configured remBase"]
```

## What stays here

The machinery that the four default styles share (the options and the rule for a second `configure`, the bind on first use, the `version`, the forwarding of each member by name and the deferred `StyleSheet.create` and `css`) is `createDeferredStyle` of the core (`packages/core/src/engine/deferredStyle.ts`), and the engine of the options is `createConfiguredEngine`. This file keeps what only React Native has: the holder of the base theme and the `ThemeContext`, `bindHolder(holder, ThemeContext, settings)` (there is no engine), `styled` as a stand-in over `assertNativeTag`, the members of the platform `StyleSheet` with a `create` whose sheets have `prepare` and `resolve` and no entry of their own, `withTheme`, `withStyle`, and `useMediaQuery`, which reads `remBase` from the options.

## The data

`Theme` is the binding's own (`../themeTypes.ts`), which extends the core's: the options, `styled`, `useTheme` and
`ThemeContext` read it.

`DefaultStyleOptions` extends `StyleOptions<Theme>` with `serverTheme` and its deprecated alias `theme`. React
Native has no server components, so either one is the base theme that components read with no provider
above (the name is the web binding's, so one setup module runs on both); with both, `serverTheme` wins and a
development build warns (`pickServerTheme` of the core). The state is a holder `{ baseTheme }`, the options
of the shared configuration (`createConfiguration`: one for the program, read by every binding), the bound style (or none) and a `version` (both `createDeferredStyle`'s), and one `ThemeContext` created at once,
so it can be exported before the style exists.

## What it guarantees

- `configure` is once for the program and shared with every other binding (`packages/core/src/engine/configuration.md` of the core):
  the first call throws once any default style of the program is made
  (`configure must be called before the default style is used.`). A later call is compared only in
  development and in test: the same options by value do nothing; other options throw
  `configure was already called.` in test, and in development they replace the first ones with a warning
  and the style binds again, so the stand-ins are made again for it. Anywhere else (production, no
  `NODE_ENV`) the first call wins and a later one does nothing.
- A module may define before `configure`: `styled(Component)(...)` is a stand-in function that makes the real
  component on its first render (`createLazyFunction`); a sheet of an object or of a function of the theme
  and `css()` are deferred until read or resolved. A string tag still throws at once (`assertNativeTag`).
  The stand-in is registered with its parts (`registerStyled` of `../styled/flatStyled.ts`), and `styled`
  over a stand-in flattens as `createStyled` does (`flattenStyled`): the real component is made over the
  base with the merged styles and options.
- `configure` tells `warnAboutLateRemBase` (`../native/unitValues.ts`) the `remBase` it sets, before it keeps the options: a `rem()` call that ran earlier with another base is warned about once in development (#222).
- `configure` calls `warnAboutDeprecatedOptions` (`../window/warnStyle.ts`) with its options, so `lengthKeys` is warned about at `configure`, before anything renders, and not first when `bindHolder` runs on first use (#235). `bindHolder` keeps its own call for `createStyle`; the message is kept in the `warned` set of `warnStyle.ts`, so it prints once in total.
- `configure` registers no driver: `useLayoutTransition` reads `animated` from the stored options, so it finds it before the default style is made, and a call that is ignored changes nothing (#314).
- `keyframes` and `globalStyles` are the core's, so they work before `configure`.
- `ThemeContext` is the same object before and after the style is made.
- `useMediaQuery` reads `remBase` from the settings, or the default 16.

## Decisions

- Lazy binding rather than a required `configure` call: the order of module loading is the app's.
- A definition does not bind: it was bound at once before (`styled(tag)`, `StyleSheet.create(fn)` called
  `getStyle()`), which made a build that loads the component modules before the theme module fail.
- `ThemeProvider`, `Global` and `ThemeScope` call the bound member as a function, not as a component, so
  they add no wrapper.

## Limits

- After the first use the options cannot change; there is no reset. `animated` is one of them: an app that
  wants animations gives it to `configure` before any member is used.
