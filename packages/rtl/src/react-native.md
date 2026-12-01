# react-native.ts

## What it does

The entry `@umber-style/rtl/react-native`: `Direction` (`nativeDirection.ts`) and its props `DirectionProps`.
`react`, `react-native` and `@umber-style/react-native` are optional peers of the package.

## Why it exists

`Direction` is the one component per platform that only sets the direction. The plugin is the same on every
platform: `rtl()` of the root, given once to `configure`. Here `Direction` is a `View` with the `direction`
style, which also tells the binding the direction.

## The logic

```mermaid
flowchart LR
  entry["@umber-style/rtl/react-native"] --> direction["Direction: a View with direction, and the context of the binding"]
```

## Limits

- It holds no plugin: pass `rtl()` of `@umber-style/rtl` to `configure` of `@umber-style/react-native`.
