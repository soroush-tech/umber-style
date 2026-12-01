# react-native.ts

## What it does

The entry `@umber-style/rtl/react-native`: `Direction` (`nativeDirection.ts`) and its props
`DirectionProps`. `react` and `react-native` are optional peers of the package.

## Why it exists

The same name as on the web, for a subtree laid out in one direction: here a `View` with the `direction`
style, since the platform has no CSS for the plugin to write.

## The logic

```mermaid
flowchart LR
  entry["@umber-style/rtl/react-native"] --> direction["Direction: a View with direction"]
```

## Limits

- It knows nothing of `rtl()` or `dir()`, which are for the web.
