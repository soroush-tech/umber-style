# DirectionContext.ts

## What it does

`DirectionContext` holds the direction of the nearest `Direction` of the binding (`Direction.ts`), and where there is none that of
the app: `'rtl'` when the whole app is right to left (`isAppRtl`, `../native/platform.ts`), else `'ltr'`. It is internal: the entry of the binding does not export it.

## Why it exists

The direction is a style input of the binding, like the theme: a component's native style depends on it
when a plugin works on native styles. The binding owns the context so that it knows no package of
direction: `Direction.ts` provides it, `nativePlugins.ts` reads it, and the plugin is told its value.

## The logic

```mermaid
flowchart LR
  app["isAppRtl"] -->|"no Direction above"| context
  direction["Direction (Direction.ts) provides"] --> context["DirectionContext"]
  context --> read["usePluginDirection, only when a plugin has native"]
  read --> plugin["native(style, { dir })"]
```

## What it guarantees

- A component under no provider reads the direction of the app, and `'ltr'` where nothing sets one.
- A `Direction` wins over it, in both directions.

## Decisions

- In an app that is right to left the platform swaps left and right by itself. A plugin that was told `'ltr'` there did not know it:
  `keep()` ended on the other side, and a `translateX` was not flipped (#447). Told `'rtl'`, `rtl()` gives a start or an end, which
  the platform does not swap, so nothing is mirrored twice.

## Limits

- It is read only when a configured plugin has `native`; with none, a component does not subscribe to it.
