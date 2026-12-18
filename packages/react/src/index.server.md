# index.server.ts

Build: server (the entry under the `react-server` condition: no hook, no context).

## What it does

It is the public entry of `@umber-style/react` for server components. It makes the server default style once
and exports its members: `configure`, `getEngine`, `styled`, `StyleSheet`, `useStyle`, `withStyle`, `useStyleValue`, `useCache`, `useTheme`, `withTheme`,
`readTheme`, `ThemeProvider`, `apply`, `css`, `themeClass`, `when`, `whenScheme`, `keyframes`,
`globalStyles`, `Global`, and `Direction`, made over its `styled` by the same `./styled/Direction.ts` as the client build. It re-exports the core's math helpers, `defineTheme` (with its types) and the four
marks of a theme (`variable`, `fallback`, `val`, `asIs`), `createCache` of `@umber-style/cache`, `ThemeScript` (the same component as the client build, `./script/`, #180), `createStyle.server` and
`defaultStyle.server`, and the types.

## Why it exists

A server component must not import anything that calls a hook or makes a context. This entry reaches only the
files of the server build, so the bundle of server components holds none of the client build. Compared with
`index.ts`, it has `readTheme` and lacks `ThemeScope`, `useThemeClass`, `ThemeContext`, `CacheProvider` and
`useMediaQuery` and `useSwitchTheme`.

## The logic

```mermaid
flowchart LR
  shared["readSharedState 'react.server-default-style@1'"] --> make["createDefaultStyle of defaultStyle.server"]
  make --> names["destructured named exports"]
  core["core: add, alpha, at, divide, multiply, negate, rem, state, subtract, setNonceSource"] --> out["public API"]
  names --> out
  cs["./style/createStyle.server.ts, ./style/defaultStyle.server.ts, types.ts"] --> out
```

## What it guarantees

- The files it reaches are exactly `./global/Global.server.ts`, `./theme/ThemeProvider.server.ts`, `./style/createStyle.server.ts`,
  `./style/createWrappers.ts`, `./style/defaultStyle.server.ts`, `./style/defaultStyled.ts`, `index.server.ts`, `./styled/Direction.ts`, `./server/inlineStyles.server.ts`, `./theme/plainTheme.ts`,
  `./server/serverContext.ts`, `./server/styleElements.ts`, `./styled/styled.server.ts`, `./styled/styledParts.ts`, `types.ts` and
  `./hooks/useStyleValue.server.ts`; it reaches three client components only by reference, `./global/GlobalRelease.ts`,
  `./server/NonceStyles.tsx` and `./theme/ProviderScope.tsx` (`serverGuard.test.ts`).
- It calls no hook, makes no context and imports nothing of the client build.
- `setNonceSource` is the core's: the style elements of this build carry the nonce that the source it registers gives each request (`./server/serverContext.ts`).

## Decisions

- The named exports are one destructuring of the default style, and its declaration prints their types as inferred: `useTheme: () => Theme`, `styled: Styled<Theme>`. `Theme` is an interface, which a declaration writes by name, so what an app registers in `Register` or merges into `Theme` reaches every one of them, and a library that re-exports them with inferred types (`export const useDsTheme = () => useTheme()`) prints `Theme` too. A type that a build evaluates is not written by name: `themeClass` and `when` take `DeepPartialObject<Theme>` of the core for that reason (`packages/core/src/theme/tokens.md` of the core).
- `readTheme` is the same function as `useTheme`: a server component calls it without the name of a hook.
- The shared-state key is not the client's, so one program may hold both builds.
- Every folder has two indexes, `index.ts` for the client build and `index.server.ts` for this one, and this entry reaches the folders only through `style/index.server.ts`: a folder's `index.ts` names files that call a hook or make a context, and an import of it would load them in the server build. `serverGuard.test.ts` fails when a file of this build imports an `index.ts`.

## Limits

- No `CacheProvider` here: the server build has no context to carry a cache.
