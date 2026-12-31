# index.server.ts

Build: server (the entry under the `react-server` condition: it runs no hook and holds no context).

## What it does

It is the public entry of `@umber-style/react` for server components. It makes the server default style once
and exports its members: `configure`, `getEngine`, `styled`, `StyleSheet`, `useStyle`, `withStyle`, `useStyleValue`, `useCache`, `useTheme`, `withTheme`,
`readTheme`, `ThemeProvider`, `apply`, `css`, `themeClass`, `when`, `whenScheme`, `keyframes`,
`globalStyles`, `Global`, and `Direction`, made over its `styled` by the same `./styled/Direction.ts` as the client build. It re-exports the core's math helpers, `defineTheme` (with its types) and the four
marks of a theme (`variable`, `fallback`, `val`, `asIs`), `createCache` of `@umber-style/cache`, `ThemeScript` (the same component as the client build, `./script/`, #180), `themeScript` and `themeAttributes` (of the core, #330), `createStyle.server` and
`defaultStyle.server`, and the types. It also exports six names as client references (#200): `useMediaQuery`, `useSwitchTheme`, `useSelectTheme`, `CacheProvider`,
`ThemeScope` and `useThemeClass`, each from a `'use client'` module, so that a server component, and the shared declarations of `umber-style/react-hybrid`, can import them.

## Why it exists

A server component must not import anything that calls a hook or makes a context. This entry reaches only the
files of the server build, so the bundle of server components holds none of the client build. Compared with
`index.ts`, it has `readTheme` and lacks `ThemeContext`: a context object is neither a component nor a hook, so it
has no reference to be.

## The logic

```mermaid
flowchart LR
  shared["readSharedState 'react.server-default-style@1'"] --> make["createDefaultStyle of defaultStyle.server"]
  make --> names["destructured named exports"]
  core["core: add, alpha, at, divide, multiply, negate, rem, px, ms, em, s, deg, turn, state, subtract, setNonceSource"] --> out["public API"]
  names --> out
  refs["client references: useMediaQuery, useSwitchTheme, useSelectTheme, CacheProvider, ThemeScope, useThemeClass ('use client' modules)"] --> out
  cs["./style/createStyle.server.ts, ./style/defaultStyle.server.ts, types.ts"] --> out
```

## What it guarantees

- The files it reaches are exactly `./global/Global.server.ts`, `./theme/ThemeProvider.server.ts`, `./style/createStyle.server.ts`,
  `./style/createWrappers.ts`, `./style/defaultStyle.server.ts`, `./style/defaultStyled.ts`, `index.server.ts`, `./styled/Direction.ts`, `./server/inlineStyles.server.ts`, `./theme/plainTheme.ts`,
  `./server/serverContext.ts`, `./server/styleElements.ts`, `./styled/styled.server.ts`, `./styled/styledParts.ts`, `types.ts` and
  `./hooks/useStyleValue.server.ts`, and the two indexes `./cache/index.server.ts` and `./hooks/index.server.ts`; it reaches seven client modules only by reference, `./global/GlobalRelease.ts`,
  `./server/NonceStyles.tsx`, `./theme/ProviderScope.tsx` and the four modules of the client references:
  `./cache/CacheProvider.tsx`, `./hooks/useMediaQuery.ts`, `./hooks/useSwitchTheme.ts` and
  `./theme/DefaultThemeScope.tsx` (which holds two) (`serverGuard.test.ts`).
- It calls no hook, makes no context and imports nothing of the client build. The client references are
  not run by it: under a bundler they are references, and where a server loads the build with no bundler
  they are loaded with the server build of React, so none of them names a React hook or makes a context
  when it loads (a namespace import, a context made on first use; `index.server.test.ts` and `smoke:packed`).
- `setNonceSource` is the core's: the style elements of this build carry the nonce that the source it registers gives each request (`./server/serverContext.ts`).

## Decisions

- The named exports are one destructuring of the default style, and its declaration prints their types as inferred: `useTheme: () => Theme`, `styled: Styled<Theme>`. `Theme` is an interface, which a declaration writes by name, so what an app registers in `Register` or merges into `Theme` reaches every one of them, and a library that re-exports them with inferred types (`export const useDsTheme = () => useTheme()`) prints `Theme` too. A type that a build evaluates is not written by name: `themeClass` and `when` take `DeepPartialObject<Theme>` of the core for that reason (`packages/core/src/theme/tokens.md` of the core).
- `readTheme` is the same function as `useTheme`: a server component calls it without the name of a hook.
- The shared-state key is not the client's, so one program may hold both builds.
- A folder that this build uses has two indexes, `index.ts` for the client build and `index.server.ts` for this one (`cache/index.server.ts` holds `CacheProvider` alone), and this entry reaches the folders only through their `index.server.ts`: a folder's `index.ts` names files that call a hook or make a context, and an import of it would load them in the server build. `serverGuard.test.ts` fails when a file of this build imports an `index.ts`.
- `ThemeContext` stays out of the client references: a context object cannot cross to the browser as a reference.
- `ThemeScope` and `useThemeClass` are one new `'use client'` module that reads the default style of the client entry when called, and not the default style of this build: the marks that they read are the client's.

## Limits

- `CacheProvider` here is a reference: the server build does not carry a cache itself; the client does.
- A bundler of server components that turns the four modules into references is not run in this repository; the checks are the file graph and the Node load.
