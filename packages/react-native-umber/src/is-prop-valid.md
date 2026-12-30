# is-prop-valid.ts

## What it does

Re-exports `@umber-style/is-prop-valid/react-native`, the default export too. It is the entry `react-native-umber/is-prop-valid`.

## Why it exists

`react-native-umber` is the one install of its platform: a path of its own for each part, so an app imports only
what it uses. No code of its own.

## The logic

```mermaid
flowchart LR
  app["import from react-native-umber/is-prop-valid"] --> file["is-prop-valid.ts"]
  file --> source["export * of the package of the family"]
```

## What it guarantees

- The same values and types as the package it re-exports, with the same identity, under every export
  condition that package has: the condition is resolved again from this file.
