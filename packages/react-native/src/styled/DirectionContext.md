# DirectionContext.ts

## What it does

`DirectionContext` holds the direction of the nearest `Direction` (`@umber-style/rtl/react-native`), `'ltr'`
by default. It is exported by the binding.

## Why it exists

The direction is a style input of the binding, like the theme: a component's native style depends on it
when a plugin works on native styles. The binding owns the context so that it knows no package of
direction: `Direction` provides it, `nativePlugins.ts` reads it, and the plugin is told its value.

## The logic

```mermaid
flowchart LR
  direction["Direction (a package) provides"] --> context["DirectionContext"]
  context --> read["usePluginDirection, only when a plugin has native"]
  read --> plugin["native(style, { dir })"]
```

## What it guarantees

- A component under no provider reads `'ltr'`.

## Limits

- It is read only when a configured plugin has `native`; with none, a component does not subscribe to it.
