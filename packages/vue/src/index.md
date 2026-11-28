# index.ts

## What it does

The entry of `@umber-style/vue`. It makes the default style once, exports its members by name (`configure`,
`getEngine`, `styled`, `StyleSheet`, `useStyle`, `useStyleValue`, `useTheme`, `ThemeProvider`, `ThemeScope`, `useThemeClass`,
`apply`, `css`, `themeClass`, `when`, `whenScheme`, `keyframes`, `globalStyles`, `Global`), and re-exports the
rest of the public API.

## Why it exists

The package's public API is this one file. The default style is taken with `readSharedState` under the name
`vue.default-style@1`, so two copies of the binding in one program share one default style, and a component of
one copy reads the provider of the other (the comment says so). The umbrella package re-exports it as
`umber-style/vue`.

## The logic

```mermaid
flowchart LR
  ds["defaultStyle.createDefaultStyle"] --> sh["readSharedState vue.default-style@1"]
  sh --> mem["annotated named exports: configure, styled, ..."]
  core["@umber-style/core"] --> h["add, alpha, at, divide, multiply, negate, state, subtract, setNonceSource"]
  cp["CacheProvider.ts"] --> api["package entry"]
  cr["createStyle.ts: bindEngine, createStyle"] --> api
  df["defaultStyle.ts: createDefaultStyle, DefaultStyleOptions"] --> api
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

- The named exports are annotated one by one (`export const useTheme: Defaults['useTheme'] = defaults.useTheme`), where they were a destructuring. A declaration emitted from an inferred type prints the type that the theme is when the package is built, so `Styled<AppTheme>` came out as `Styled<Theme>` and an app's `Register` never reached it; an annotation is printed as it is written, and the app's compiler evaluates `AppTheme`. The runtime is the same.
- The helpers `add`, `alpha`, `at`, `divide`, `multiply`, `negate`, `state`, `subtract` are the core's, not the
  binding's. The React Native entry has its own `alpha` and calc helpers; the reason is not recorded here.
