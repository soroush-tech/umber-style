# index.ts

## What it does

The entry of `@umber-style/react-native`. It makes the default style once, exports its members by name
(`configure`, `styled`, `StyleSheet`, `useStyle`, `useStyleValue`, `withStyle`, `ThemeProvider`, `useTheme`, `withTheme`, `css`, `when`, `whenScheme`, and
the rest), exports `Direction` (a `View` with the style of a direction, `styled/Direction.ts`, with the type `DirectionProps`; the context it provides, `DirectionContext`, is not exported), exports `at` (the core's function, typed for a native style, `style/at.ts`), and re-exports `state` (with the types `StateName`, `StateKey` and `NestedKey`, the keys that `at` takes, and `Register`) `defineTheme` (with the types `DefinedTheme`, `ThemeModes` and `ThemePath`) and the four marks of a theme (`variable`, `fallback`, `val`, `asIs`) from the core, `createCache` of `@umber-style/cache` (the one function the cache package, the other bindings and the umbrella name), `CacheProvider`, `useSwitchTheme` and `useSelectTheme` (with the types `SwitchThemeName`, `SwitchThemeResult` and `SelectThemeResult`; they are style-independent, so they are exported directly from `theme/`), `createStyle`, the calc helpers, `alpha`, and
the types.

## Why it exists

The package's public API is this one file. The default style is taken with `readSharedState` under the name
`react-native.default-style@1`, so that two copies of the binding in one program share one default style: a
component of one copy then reads the provider of the other (the comment says so). The umbrella package
re-exports this entry as `umber-style/react-native`.

## The logic

```mermaid
flowchart LR
  ds["defaultStyle.createDefaultStyle"] --> shared["readSharedState react-native.default-style@1"]
  shared --> members["named exports: configure, styled, StyleSheet, ..."]
  core["@umber-style/core"] --> marks["state, NestedKey, StateName, StateKey, Register"]
  cp["./style/CacheProvider.ts"] --> out["package entry"]
  cs["./style/createStyle.ts"] --> out
  calc["./native/calc.ts, ./native/alpha.ts"] --> out
  types["types.ts, pluginTypes.ts, ./native/nativeStyle.ts, ./style/defaultStyle.ts types"] --> out
  members --> out
  marks --> out
  nativeAt["./style/at.ts"] --> out
```

## What it guarantees

- One default style for the whole program, however many copies of the package are loaded.
- Creating it does not touch the platform or read a theme: `createDefaultStyle` makes the style lazily.
- `export *` of `defaultStyle`, `nativeStyle` and `types` adds only what those files export.
- `NativeLength`, `NativeTheme`, `MediaQueryOptions`, `StateName` and `StateKey` are exported as types only. `SharedLength`, `SharedLengthStep`, `SharedLengthThemeKey` and `SharedTheme`, the core types that `NativeLength` and `NativeTheme` alias, are exported too, so that the declarations name them from this package.
- `state` is the core's function, the same object as in every other entry, so a style made with any of them
  holds the same key.
- `setNonceSource` is the core's, exported so that every binding has the name: React Native has no style elements and no server components, and nothing here reads it.

## Decisions

- The named exports are one destructuring of the default style, and its declaration prints their types as inferred: `useTheme: () => NativeTheme<Theme>`, `styled: Styled<NativeTheme<Theme>>`, with the binding's `Theme` (which extends the core's). `Theme` is an interface, which a declaration writes by name, so what an app registers in `Register` or merges into `Theme` reaches every one of them, and a library that re-exports them with inferred types (`export const useDsTheme = () => useTheme()`) prints `Theme` too. A type that a build evaluates is not written by name: `themeClass` and `when` take `DeepPartialObject<Theme>` of the core for that reason (`packages/core/src/theme/tokens.md` of the core).
- The members are destructured from one object, so a name exists once and has one definition.
- `alpha` and the calc helpers are the package's own here, while the Vue entry re-exports the core's.
  The reason is not recorded in this file.
