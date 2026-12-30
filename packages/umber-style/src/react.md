# react.ts

## What it does

Re-exports everything of `react-umber` (`export * from 'react-umber'`). It is the file that `umber-style/react` loads, with the full web types of the React binding.

## Why it exists

`umber-style` keeps its import paths and takes each platform from the umbrella of that platform (#267), so the two names cannot differ. `react` is the web: no platform switch and no types of its own. One source that runs on the web and on React Native imports `umber-style/react-hybrid`.
`umber-style/react` used to be the hybrid entry (0.1.0 to 0.11.0); it was switched directly, with no deprecation step, because everyone reads `react` as the web (#128).

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react"] --> file["react.ts"] --> umbrella["react-umber"] --> pkg["@umber-style/react"]
```

## What it guarantees

- The React binding, unchanged, with its own types (test "re-exports the umbrella of each platform on the paths of that platform" and the type test `webTypes.test.tsx`).
- No `react-native` condition: a bundler for React Native gets the web binding there.
- No code of its own.
