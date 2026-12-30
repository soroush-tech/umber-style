# shared.ts

## What it does

Declares the types of `@umber-style/react-hybrid` for the compiler under every condition except `react-server`:
the styling that runs on the web and on React Native. It re-exports `sharedCommon.ts` and adds what the
two client platforms have: `SharedStyle<T>` (the common styling plus `ThemeContext`, `ThemeScope` and
`useThemeClass`), `MediaQueryOptions`, and the declarations `ThemeContext`, `createStyle` and
`createDefaultStyle`. `ThemeScope`, `useThemeClass`, `CacheProvider`, `useMediaQuery`, `useSwitchTheme` and `useSelectTheme`
are in `sharedCommon.ts` since #200: the server build exports them too, as client references. `createStyle<T, const K>`
infers `K`, the length keys of its style (`SharedStyle<T, K>`), from the `lengthKeys` option, default the default keys
(#195); `shared.server.ts` does the same. `K` can also be given explicitly with no `lengthKeys`
(`createStyle<T, 'space' | 'sizes'>(theme)`): that form stays after the option goes in 1.0 (#234). Types and declarations only; it is never loaded.

## Why it exists

At run time the entry is the web binding or the React Native binding, picked by an export condition. For
the compiler the `types` condition points here, so one source type-checks the same under both. The
server version is `shared.server.ts`. The tests `sharedTypes.test.tsx` and `sharedSource.test.tsx` use
it.

## The logic

```mermaid
flowchart TD
  common["sharedCommon.ts"] --> shared["shared.ts"]
  shared --> ctx["ThemeContext: undefined with no provider above"]
  shared --> scope["ThemeScope: web, the wrapper of the nearest nested provider again, else its children"]
  shared --> cls["useThemeClass: web, the class of that wrapper, else undefined"]
  shared --> cache["CacheProvider: web, the subtree's cache; native, its children"]
  shared --> mq["useMediaQuery: web matchMedia or defaultMatches; native, the window"]
  shared --> make["createStyle, createDefaultStyle with configure, both taking MotionOptions (animated, remBase)"]
```

## The data

- `MediaQueryOptions.defaultMatches` (the type of the core, `packages/core/src/engine/engineTypes.ts`, re-exported): the answer where it cannot be known yet (a server render on the
  web), default false.
- `SharedStyle<T>`: `SharedStyleBase<T>` with `ThemeContext: Context<T | undefined>`, `ThemeScope(props)` and
  `useThemeClass()`.

## What it guarantees

- A source typed against it compiles for the web and for React Native.
- No code is emitted.

## Decisions

- The platform differences are written in the doc comments of each declaration (what it does on the web,
  what on React Native) instead of two sets of types.

## Under the `react-native` condition

`shared.native.ts` is the file the `types` of `@umber-style/react-hybrid` is under `react-native`: it
re-exports this file and names a type of `@umber-style/react-native`, which loads the binding and with it the
merge into the core's `NativeStyleTypes`. Under every other condition nothing loads the binding, so the
`native` part of a shared style takes any keys (see `shared.native.md`).

## Limits

- The declarations describe the behaviour of two bindings; nothing in this file checks that either one
  matches (the tests do). `sharedNames.test.ts` checks that every name declared here is exported by the web
  entry and by the React Native entry.
