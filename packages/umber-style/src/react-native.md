# react-native.ts

## What it does

Re-exports everything of `react-native-umber`. It is the file of the subpath `umber-style/react-native`.

## Why it exists

The path is kept; the platform comes from its umbrella. Only the hybrid entry has a `ThemeScript` on React Native.

## The logic

```mermaid
flowchart LR
  a["import from umber-style/react-native"] --> file["react-native.ts"] --> umbrella["react-native-umber"] --> pkg["@umber-style/react-native"]
```

## What it guarantees

- The names of the React Native binding, with the same identity.
- No code of its own, no browser global.
