# Direction.ts

## What it does

`Direction` and its props type `DirectionProps`: `<Direction dir="rtl">...</Direction>` renders its children
in a `View` whose style is `{ direction: 'rtl' }` (or `'ltr'`), inside the provider of `DirectionContext` with
the same value. The platform lays that subtree out in the direction at once; the plugin `rtl()` of
`@umber-style/rtl`, in `configure`, is told the direction by the binding and mirrors what the platform does not:
the styles that name a side, transforms, shadows and the `textAlign` of a `TextInput`.

## Why it exists

React Native has no CSS, so there is no `:dir()`. The platform mirrors layout itself (rows,
alignment, the start and end forms; not `marginLeft` and the other styles that name a side) under the `direction` style of a `View`, and an area of another direction is
a `View` with it. The direction of the whole app is the platform's (`I18nManager`, which needs a reload to
change), and it is what the plugin is told where there is no `Direction` (`DirectionContext.md`); `Direction` changes with a render. One name, `Direction`, in every binding, and only it sets the
direction: the plugin is the same everywhere. The component is the binding's because the context it provides
is the binding's own (`DirectionContext.ts`, not exported).

## The logic

```mermaid
flowchart LR
  styles["DIRECTIONS: the style of each direction"] --> component["Direction({ dir, children })"]
  component --> provider["DirectionContext.Provider value=dir"]
  provider --> view["platformView with the style of dir, around the children"]
  provider -.-> plugin["the binding tells native(style, { dir, isAlignMirrored }) of the plugins the direction"]
```

## What it guarantees

- A `Direction` inside another sets its own subtree, for the layout and for the plugin.
- Changing `dir` is a render below it: no reload.
- Importing the file touches no platform value: `platformView` is read when it renders, and the two styles
  are plain objects.

## Limits

- Without `rtl()` in `configure` only what the platform mirrors follows the direction, and a `dir()` value, which takes its side.
- Native parts that follow only the app-wide setting (text input direction, the starting edge of a
  horizontal `ScrollView`, native navigation transitions, system dialogs) do not follow it.
- The tests run against a stand-in of the platform (`vitest.react-native.ts`). Places were measured by hand on two phones, 2027-01-01.
