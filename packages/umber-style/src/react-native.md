# react-native.ts

## What it does

Re-exports everything of `@umber-style/react-native` (`export * from '@umber-style/react-native'`). It is
the file of the subpath `umber-style/react-native`. `umber-style/react-hybrid` loads `react-hybrid-native.ts`
under the `react-native` export condition, which adds a `ThemeScript` that renders nothing.

## Why it exists

The umbrella gives each binding as a subpath, and shared code imports from `umber-style/react-hybrid` so that
one source runs on the web and on React Native. For a bundler that sets the `react-native` condition,
the `exports` map sends that import to `react-hybrid-native.ts`, which is this file plus `ThemeScript`.

## The logic

```mermaid
flowchart TD
  a["umber-style/react-native"] --> file["react-native.ts"]
  file --> pkg["@umber-style/react-native"]
```

## What it guarantees

- The names are those of the React Native binding, with the same identity.
- No code of its own, no browser global.

## Limits

- The `react-native` condition is not combined with `react-server` here: the React Native binding has no
  server build (the header of `shared.server.ts` says so).
