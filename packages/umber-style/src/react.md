# react.ts

## What it does

Re-exports everything of `@umber-style/react` (`export * from '@umber-style/react'`). It is the file that
`umber-style/react` loads, with the full web types of the binding, and also the file that
`umber-style/react-hybrid` loads at run time on the web.

## Why it exists

The umbrella gives each binding as a subpath. `react` is the web, like every other entry of the umbrella: no
platform switch and no types of its own, so a web app gets the declarations of the binding through this
re-export (a top-level selector, `display: 'grid'`, `useStyleValue`). One source that runs on the web and on
React Native imports `umber-style/react-hybrid` instead, whose `exports` map reuses this file for the web
(`default`) and `react.server.ts` for `react-server`, and takes the `react-native` file and the shared types
on its own.

## The logic

```mermaid
flowchart TD
  imp["import from umber-style/react"] --> cond{"export condition"}
  cond -->|react-server| server["react.server.ts"]
  cond -->|default| web["react.ts"]
  web --> pkg["@umber-style/react"]
  server --> pkg
  hyb["import from umber-style/react-hybrid, default"] --> web
  hyb2["react-hybrid, react-server"] --> server
  hyb3["react-hybrid, react-native"] --> native["react-hybrid-native.ts"]
  hyb4["react-hybrid, types"] --> types["shared.ts, or shared.server.ts under react-server"]
```

## What it guarantees

- On the web `umber-style/react` is the React binding, unchanged, with its own types (test "each binding
  exposes createStyle and the default style" and the type test `webTypes.test.tsx`).
- No `react-native` condition on `umber-style/react`: a bundler for React Native gets the web binding there.
- No code of its own.

## Decisions

- The web entry and the web code of the hybrid are one file, so the two cannot drift (test "the exports map
  points at files that exist, with the platform switch on /react-hybrid").
- `umber-style/react` used to be the hybrid entry (0.1.0 to 0.11.0); it was switched directly, with no
  deprecation step, because everyone reads `react` as the web (#128).

## Limits

- The `react-native` binding and this one export different sets of names; the shared types (`shared.ts`)
  are the common part, and are what the compiler sees under `umber-style/react-hybrid`.
