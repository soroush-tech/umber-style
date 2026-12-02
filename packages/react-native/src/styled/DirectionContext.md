# DirectionContext.ts

## What it does

`DirectionContext` holds the direction of the nearest `Direction` of the binding (`Direction.ts`), `'ltr'`
by default. It is internal: the entry of the binding does not export it.

## Why it exists

The direction is a style input of the binding, like the theme: a component's native style depends on it
when a plugin works on native styles. The binding owns the context so that it knows no package of
direction: `Direction.ts` provides it, `nativePlugins.ts` reads it, and the plugin is told its value.

## The logic

```mermaid
flowchart LR
  direction["Direction (Direction.ts) provides"] --> context["DirectionContext"]
  context --> read["usePluginDirection, only when a plugin has native"]
  read --> plugin["native(style, { dir })"]
```

## What it guarantees

- A component under no provider reads `'ltr'`.

## Limits

- It is read only when a configured plugin has `native`; with none, a component does not subscribe to it.
