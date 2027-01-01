# Direction

An area in one direction. See [Right to left](../../../docs/right-to-left.md#react-native).

## API

```text
import { Direction } from '@umber-style/react-native'

<Direction dir="rtl">{children}</Direction>
```

It renders its `children` in a `View` whose style is `{ direction: 'rtl' }` (or `'ltr'`): the platform lays that subtree out in that direction at once, with no `I18nManager` and no reload. A `Direction` inside another sets its own subtree. `DirectionProps` is `dir` (`'ltr'` or `'rtl'`, required) and `children`.

It also gives the direction to the styled components and `useStyle` below it: they read it when a plugin of `configure` has `native` (`rtl()` of `@umber-style/rtl` does), or when their styles hold a `dir()` or `keep()` value of that package. Without the plugin the layout follows the direction and `dir()` takes the side of it; with it, transforms, shadow offsets and the `textAlign` of a `TextInput` flip as well (the platform mirrors that of a `Text`). Styles that name `left` or `right`, such as `marginLeft`, [stay as they are written](../../../docs/right-to-left.md#what-direction-does-not-mirror): write `marginStart`. The context is the binding's own and is not exported.

## Examples

A right-to-left area:

```tsx
const page = (
  <Direction dir="rtl">
    <Text>Plan</Text>
  </Direction>
)
```
