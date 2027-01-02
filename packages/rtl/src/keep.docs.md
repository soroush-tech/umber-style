# keep()

A value that is never flipped. How to set up right to left is in [Right to left](../../../docs/right-to-left.md).

## API

```text
keep<T extends string | number>(value: T): T     // or a live value
keep<T extends KeepTransformList>(value: T): T   // a value of an item may be live
```

It takes one value, with no options. It returns a marked value, typed as the value it is given. It throws nothing. A list is a React Native transform list.

The value, or a value of an item of the list, may be a live value of `useStyleValue` (or, on React Native, of `useDerivedValue`), as a side of `dir()` may.

On the web, `left: keep(0)` writes one plain declaration, as it is given, for both directions, with `rtl()` and without it. Without `keep`, `rtl()` writes a pair under `:dir()` for `left`. It goes in any declaration, at any nesting, and in a step of an animation. A live value is written as its reference (`var(...)`), and its setter writes no rule.

On React Native the value stays on the side that is written too: under a right-to-left `Direction`, `rtl()` gives `marginLeft: keep(8)` as `marginEnd: 8`, which is on the left there. There it also takes a transform list, for a translation that the platform has already mirrored (a shift measured from a layout, which React Native has laid out from the right): `transform: keep([{ translateX: shift }, { scaleX: scale }])` stays as written under `rtl()`, where `transform: [{ translateX: shift }]` is flipped. A list goes in a style of `@umber-style/react-native` and in the `native` part of a shared style. A web style and the top of a shared style reject it, since a web `transform` is text.

There `keep()` is also a value of a key in an item of a list (`transform: [{ translateX: keep(shift) }, { translateX: 8 }]`), and `rtl()` flips the other items only.

In the `style` prop of a styled component of React Native a live value is followed, as `keep(shift)` and inside a list, also on a side of a `dir()` in that list. It is not flipped, and the element stays the same after a change of `Direction`. With the animated entry it is followed on the UI thread and the component renders the animated form; without the entry it is the number of the plain value.

A step of an animation that holds `keep()` stays as it is written on React Native too, in a `Direction` and in an app that is right to left as a whole: write it where the component has mirrored its steps itself.

## Examples

A translation that the platform has mirrored already:

```ts
import { keep } from '@umber-style/rtl'
import type { SharedStyleObject } from '@umber-style/react-hybrid'

export const indicator = (shift: number, scale: number) =>
  ({
    native: { transform: keep([{ translateX: shift }, { scaleX: scale }]) },
  }) satisfies SharedStyleObject
```

A live translation that is not flipped, such as the indicator of the tabs, on React Native:

```tsx
const Indicator = styled(View)({ width: 100, height: 2 })

function TabIndicator() {
  const [shift] = useStyleValue(40)
  return <Indicator style={{ transform: keep([{ translateX: shift }, { scaleX: 2 }]) }} />
}
```

## Limits

- On React Native without `rtl()`, the key is passed on as it is written: Android draws a border of `keep()` on the other side under a right-to-left `Direction`.
- On React Native a live value is followed only from the `style` prop. In the styles of a component and in a sheet entry the value is kept, but the element is not the animated one for it.
- The `native` part of a shared style takes no live value, in a list of `keep()` or outside one: its type is the style of a component, which has none. Give the list to the `style` prop of a component of `@umber-style/react-native`.
- A live value in the `translate` list of an item is not followed, and a list of `keep()` does not take `translate` in its type.
