# index.ts

Build: client. The server build's entry is `index.server.ts`.

## What it does

It is the public entry of `@umber-style/react`. It makes the default style once, exports its members by name
(`styled`, `StyleSheet`, `useStyle`, `withStyle`, `useStyleValue`, `useTheme`, `withTheme`, `ThemeProvider`, `ThemeScope`, `useThemeClass`,
`ThemeContext`, `apply`, `css`, `themeClass`, `when`, `whenScheme`, `keyframes`, `globalStyles`, `Global`,
`configure`, `getEngine`), and re-exports the math helpers of the core, `CacheProvider`, `useMediaQuery`,
`createStyle`, `defaultStyle` and the types.

## Why it exists

The package needs one place that fixes the public names. `umber-style/react` and `@umber-style/styled`
re-export from here. The default style is held in `readSharedState` so that two copies of the binding in one
program use the same one and read each other's providers and caches.

## The logic

```mermaid
flowchart LR
  shared["readSharedState 'react.default-style@1'"] --> make["createDefaultStyle (first copy only)"]
  make --> names["annotated named exports"]
  core["core: add, alpha, at, divide, multiply, negate, state, subtract, setNonceSource"] --> out["public API"]
  names --> out
  cp["CacheProvider"] --> out
  mq["useMediaQuery, MediaQueryOptions"] --> out
  cs["createStyle.ts, defaultStyle.ts, types.ts"] --> out
```

## What it guarantees

- Importing the package makes no engine: the default style binds on first use (see `defaultStyle.md`).
- No browser global is touched at module top level.
- Names match the other bindings (`styled`, `ThemeProvider`, `useTheme`, `StyleSheet`, `useStyle`, `apply`).
- `setNonceSource` is the core's: in this build nothing reads it (a classic server render takes the nonce of a cache of the request); the server build reads it (`index.server.md`).

## Decisions

- The named exports are annotated one by one (`export const useTheme: Defaults['useTheme'] = defaults.useTheme`), where they were a destructuring. A declaration emitted from an inferred type prints the type that the theme is when the package is built, so `Styled<AppTheme>` came out as `Styled<Theme>` and an app's `Register` never reached it; an annotation is printed as it is written, and the app's compiler evaluates `AppTheme`. The runtime is the same.
- The shared-state key carries a version, `react.default-style@1`, so a change of its shape can use a new key.
- The server build uses another key, `react.server-default-style@1`, so the two builds do not share a style.

## Limits

- `index.test.ts` checks the exports. Anything not in this file or the `export *` lines is not public.
