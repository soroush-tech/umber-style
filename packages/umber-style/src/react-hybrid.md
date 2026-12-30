# react-hybrid.ts

## What it does

Re-exports everything of `react-hybrid-umber`. It is the one file of `umber-style/react-hybrid`.

## Why it exists

`react-hybrid-umber` holds the export conditions (`react-server`, `react-native`) and the shared types, and they are resolved again from this file, so the entry needs none of its own.

## The logic

```mermaid
flowchart TD
  a["import from umber-style/react-hybrid"] --> file["react-hybrid.ts"] --> u["react-hybrid-umber"]
  u -->|react-server| server["the server build of the React binding"]
  u -->|react-native| native["the React Native binding and a ThemeScript that renders nothing"]
  u -->|default| web["the React binding"]
```

## What it guarantees

- The same values and types as `react-hybrid-umber` under every condition.
- `declare module 'umber-style/react-hybrid'` merges into the same `Theme` and `StyleTypeOptions` as before the types moved (the type tests of `augment-types/`).
