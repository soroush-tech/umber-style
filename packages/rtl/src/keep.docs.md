# keep()

A value that is never flipped. How to set up right to left is in [Right to left](../../../docs/right-to-left.md).

## API

```text
keep<T extends string | number>(value: T): T
keep<T extends KeepTransformList>(value: T): T
```

It takes one value, with no options. It returns a marked value, typed as the value it is given. It throws nothing. A list is a React Native transform list.

On the web, `left: keep(0)` writes one plain declaration, as it is given, for both directions, with `rtl()` and without it. Without `keep`, `rtl()` writes a pair under `:dir()` for `left`. It goes in any declaration, at any nesting.

On React Native the value stays as it is given in both directions too. There it also takes a transform list, for a translation that the platform has already mirrored (a shift measured from a layout, which React Native has laid out from the right): `transform: keep([{ translateX: shift }, { scaleX: scale }])` stays as written under `rtl()`, where `transform: [{ translateX: shift }]` is flipped. A list goes in a style of `@umber-style/react-native` and in the `native` part of a shared style. A web style and the top of a shared style reject it, since a web `transform` is text.

There `keep()` is also a value of a key in an item of a list (`transform: [{ translateX: keep(shift) }, { translateX: 8 }]`), and `rtl()` flips the other items only.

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
