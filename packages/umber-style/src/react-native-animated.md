# react-native-animated.ts

## What it does

Re-exports `react-native-umber/animated`: the value `animated` and its type. It is the file of the subpath `umber-style/react-native/animated`.

## Why it exists

Only an app with the animation library imports it: `umber-style/react-native` must not load the library.

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react-native/animated"] --> file["react-native-animated.ts"] --> umbrella["react-native-umber/animated"] --> pkg["@umber-style/react-native/animated"]
```

## What it guarantees

- `animated` is the binding's value itself (`pnpm smoke:packed` compares them).
- No code of its own.

## Limits

- `umber-style/react-hybrid` has no animated subpath: one style module for both platforms gets `animated` from a file of the app that the bundler picks for React Native.
