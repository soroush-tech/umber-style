# is-prop-valid.native.ts

## What it does

Re-exports `@umber-style/is-prop-valid/react-native`, the default export too. It is `react-hybrid-umber/is-prop-valid` under the `react-native` condition.

## Why it exists

The web filter would drop the props of the components of React Native.

## The logic

```mermaid
flowchart LR
  cond["react-native condition"] --> file["is-prop-valid.native.ts"] --> pkg["@umber-style/is-prop-valid/react-native"]
```

## What it guarantees

- The default export is also the named one, `isPropValid`.
