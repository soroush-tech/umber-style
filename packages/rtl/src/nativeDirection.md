# nativeDirection.ts

## What it does

`Direction` of `@umber-style/rtl/react-native`: `<Direction dir="rtl">...</Direction>` renders its children
in a `View` whose style is `{ direction: 'rtl' }` (or `'ltr'`), inside the `DirectionContext` provider of
`@umber-style/react-native` with the same value. The platform lays that subtree out in the direction at once;
the plugin `rtl()` of `configure` is told the direction by the binding and flips what the platform does not
mirror. `DirectionProps` is its props.

## Why it exists

React Native has no CSS, so there is no `:dir()`. The platform mirrors layout itself (margins, padding,
`left`/`right`, borders, `row`) under the `direction` style of a `View`, and an area of another direction is
a `View` with it. The direction of the whole app is the platform's (`I18nManager`, which needs a reload to
change); `Direction` changes with a render. One name, `Direction`, on every platform, and only it sets the
direction: the plugin is the same everywhere.

## The logic

```mermaid
flowchart LR
  styles["DIRECTIONS: StyleSheet.create of ltr and rtl"] --> component["Direction({ dir, children })"]
  component --> provider["DirectionContext.Provider value=dir (the binding's)"]
  provider --> view["View with the style of dir, around the children"]
  provider -.-> plugin["the binding tells rtl().native the direction"]
```

## What it guarantees

- The two styles are made once, at load, with the platform's `StyleSheet.create`.
- A `Direction` inside another sets its own subtree, for the layout and for the plugin.
- Changing `dir` is a render below it: no reload.

## Limits

- Without `rtl()` in `configure` only the layout follows the direction: transforms, shadows and `textAlign`
  are not flipped, and `dir()` is not resolved.
- Native parts that follow only the app-wide setting (text input direction, the starting edge of a
  horizontal `ScrollView`, native navigation transitions, system dialogs) do not follow it.
- Run against a stand-in of the platform (`vitest.react-native.ts`), not on a device.
