# nativeDirection.ts

## What it does

`Direction` of `@umber-style/rtl/react-native`: `<Direction dir="rtl">...</Direction>` renders its children in a
`View` whose style is `{ direction: 'rtl' }` (or `'ltr'`). The platform lays that subtree out in the
direction at once. `DirectionProps` is its props.

## Why it exists

React Native has no CSS: `rtl()` and `dir()` do not run there, and the platform mirrors layout itself. The
direction of the whole app is the platform's (`I18nManager`, which needs a reload to change); an area of
another direction is a `View` with the `direction` style. One name, `Direction`, on every platform.

## The logic

```mermaid
flowchart LR
  styles["DIRECTIONS: StyleSheet.create of ltr and rtl"] --> component["Direction({ dir, children })"]
  component --> view["View with the style of dir, around the children"]
```

## What it guarantees

- The two styles are made once, at load, with the platform's `StyleSheet.create`.

## Limits

- Only the layout follows the direction: transforms and shadows are not flipped, as there is no plugin on
  React Native.
- Run against a stand-in of the platform (`vitest.react-native.ts`), not on a device.
