# index.ts

## What it does

The entry of `@umber-style/vue`. It makes the default style once, exports its members by name (`configure`,
`getEngine`, `styled`, `StyleSheet`, `useStyle`, `useStyleValue`, `useCache`, `useTheme`, `ThemeProvider`, `ThemeScope`, `useThemeClass`,
`apply`, `css`, `themeClass`, `when`, `whenScheme`, `keyframes`, `globalStyles`, `Global`), makes `Direction` over
its `styled` (`Direction.ts`, with its props type `DirectionProps`), `ThemeScript` (`ThemeScript.ts`, #180), `themeScript` and `themeAttributes` with the types `ThemeScriptOptions` and `ThemeChoices` (of the core, #330), `useSwitchTheme` and `useSelectTheme` (`useSwitchTheme.ts`, #181, #295), and re-exports the rest of the public API.

## Why it exists

The package's public API is this one file. The default style is taken with `readSharedState` under the name
`vue.default-style@1`, so two copies of the binding in one program share one default style, and a component of
one copy reads the provider of the other (the comment says so). The umbrella package re-exports it as
`umber-style/vue`.

## The logic

```mermaid
flowchart LR
  ds["defaultStyle.createDefaultStyle"] --> sh["readSharedState vue.default-style@1"]
  sh --> mem["named exports: configure, styled, ..."]
  core["@umber-style/core"] --> h["add, alpha, at, divide, multiply, negate, rem, px, ms, em, s, deg, turn, state, subtract, setNonceSource, variable, fallback, val, asIs"]
  cache["@umber-style/cache"] --> cc["createCache, UmberCache, UmberCacheOptions"]
  cp["CacheProvider.ts"] --> api["package entry"]
  cr["createStyle.ts: bindEngine, createStyle"] --> api
  df["defaultStyle.ts: createDefaultStyle, DefaultStyleOptions"] --> api
  ts["ThemeScript.ts"] --> api
  ty["types.ts"] --> api
  mem --> api
  h --> api
```

## What it guarantees

- One default style for the whole program, however many copies are loaded.
- Making it touches no engine: `createDefaultStyle` is lazy.
- `export *` adds only what `createStyle.ts`, `defaultStyle.ts` and `types.ts` export.
- `setNonceSource` is the core's, exported so that every binding has the name: Vue renders no server components, and nothing here reads it.

## Decisions

- The named exports are one destructuring of the default style, and its declaration prints their types as inferred: `useTheme: () => Theme`, `styled: Styled<Theme>`. `Theme` is an interface, which a declaration writes by name, so what an app registers in `Register` or merges into `Theme` reaches every one of them, and a library that re-exports them with inferred types (`export const useDsTheme = () => useTheme()`) prints `Theme` too. A type that a build evaluates is not written by name: `themeClass` and `when` take `DeepPartialObject<Theme>` of the core for that reason (`packages/core/src/theme/tokens.md` of the core).
- `createCache` is the function of `@umber-style/cache`, and `variable`, `fallback`, `val` and `asIs` are the
  marks of a theme, the core's; `defineTheme` (also the core's, with the types `DefinedTheme`, `ThemeModes` and
  `ThemePath`) writes their modes into the `$modes` of the theme.
- The helpers `add`, `alpha`, `at`, `divide`, `multiply`, `negate`, `rem`, `px`, `ms`, `em`, `s`, `deg`, `turn`, `state`, `subtract` are the core's, not the
  binding's. The React Native entry has its own `alpha` and calc helpers; the reason is not recorded here.
