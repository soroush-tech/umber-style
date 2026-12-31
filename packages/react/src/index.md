# index.ts

Build: client. The server build's entry is `index.server.ts`.

## What it does

It is the public entry of `@umber-style/react`. It makes the default style once, exports its members by name
(`styled`, `StyleSheet`, `useStyle`, `withStyle`, `useStyleValue`, `useCache`, `useTheme`, `withTheme`, `ThemeProvider`, `ThemeScope`, `useThemeClass`,
`ThemeContext`, `apply`, `css`, `themeClass`, `when`, `whenScheme`, `keyframes`, `globalStyles`, `Global`,
`configure`, `getEngine`), makes `Direction` over its `styled` (`./styled/Direction.ts`, with the type `DirectionProps`), and re-exports the math helpers of the core, `defineTheme` (with the types
`DefinedTheme`, `ThemeModes` and `ThemePath`) and the four marks of a theme
(`variable`, `fallback`, `val`, `asIs`), `createCache` (of `@umber-style/cache`, with its two types),
`CacheProvider`, `ThemeScript` (`./script/`, #180), `themeScript` and `themeAttributes` with the types `ThemeScriptOptions` and `ThemeChoices` (of the core, #330), `useMediaQuery`, `useSwitchTheme` and `useSelectTheme` (`./hooks/`, #181, #295), `createStyle`, `defaultStyle` and the types.

## Why it exists

The package needs one place that fixes the public names. `umber-style/react`, `umber-style/react-hybrid` and `@umber-style/styled`
re-export from here. The default style is held in `readSharedState` so that two copies of the binding in one
program use the same one and read each other's providers and caches.

## The logic

```mermaid
flowchart LR
  shared["readSharedState 'react.default-style@1'"] --> make["createDefaultStyle (first copy only)"]
  make --> names["destructured named exports"]
  core["core: add, alpha, at, divide, multiply, negate, rem, px, ms, em, s, deg, turn, state, subtract, setNonceSource, variable, fallback, val, asIs"] --> out["public API"]
  cache["@umber-style/cache: createCache"] --> out
  names --> out
  cp["CacheProvider"] --> out
  mq["useMediaQuery, MediaQueryOptions"] --> out
  sw["useSwitchTheme, useSelectTheme, SwitchThemeName, SwitchThemeResult, SelectThemeResult"] --> out
  cs["./style/createStyle.ts, ./style/defaultStyle.ts, types.ts"] --> out
```

## What it guarantees

- Importing the package makes no engine: the default style binds on first use (see `./style/defaultStyle.md`).
- No browser global is touched at module top level.
- Names match the other bindings (`styled`, `ThemeProvider`, `useTheme`, `StyleSheet`, `useStyle`, `apply`).
- `setNonceSource` is the core's: in this build nothing reads it (a classic server render takes the nonce of a cache of the request); the server build reads it (`index.server.md`).

## Decisions

- The named exports are one destructuring of the default style, and its declaration prints their types as inferred: `useTheme: () => Theme`, `styled: Styled<Theme>`. `Theme` is an interface, which a declaration writes by name, so what an app registers in `Register` or merges into `Theme` reaches every one of them, and a library that re-exports them with inferred types (`export const useDsTheme = () => useTheme()`) prints `Theme` too. A type that a build evaluates is not written by name: `themeClass` and `when` take `DeepPartialObject<Theme>` of the core for that reason (`packages/core/src/theme/tokens.md` of the core).
- The shared-state key carries a version, `react.default-style@1`, so a change of its shape can use a new key.
- The server build uses another key, `react.server-default-style@1`, so the two builds do not share a style.

- `createCache` is the function of `@umber-style/cache` (`createCache({ key })`), the one function that the
  cache package, the other bindings and the umbrella all name, so a library that depends on the binding
  alone can make the cache of a page. The package depends on `@umber-style/cache` for it. Rejected: the
  core's `createCache({ prefix })`, which is a different shape and stays in the core.

## Decisions

- The files are in folders by concern (`style/`, `styled/`, `theme/`, `global/`, `cache/`, `server/`, `hooks/`; each `README.md` lists its files), and this entry reads them through each folder's `index.ts`. The built output is the same files, one for each source file: the bundler follows a folder's `index.ts` to the file a name comes from, so the indexes add no module to a build.

## Limits

- `index.test.ts` checks the exports. Anything not in this file or the `export *` lines is not public.
