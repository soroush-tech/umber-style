# nativeFlips.ts

## What it does

`transformNativeStyle(style, direction, switches, isAlignMirrored, isSidesOnly)` is the work of `rtl()` on React Native: it takes one
native style and gives the style for a direction. A `dir()` value is replaced by its side of that direction
(a side left out removes the key), and a `keep()` value by the value it holds, at a top-level key and in the items of a `transform` list. Under `rtl`, with the switches of the plugin, a key that names a side goes under the start or the
end that `turnKey` gives for it (`nativeSides.ts`), also in `transitionProperty`, and the values that the platform does not mirror are flipped:
the `translateX` of `transform` (a list of `{ translateX }` and `{ translate: [x, y] }`, or a string, which
`translate.ts` flips), the horizontal offset of each `boxShadow` (text or a list), the width of `shadowOffset` and of `textShadowOffset`, and `left`/`right` of
`textAlign` where the platform does not swap them (a `TextInput`).

With `isAlignMirrored`, which the binding gives for every other component, the platform swaps `left` and `right` of
`textAlign` under `rtl` itself. Then a plain one is left as it is, and a side that `dir()` or `keep()` gave is swapped, so
that the platform puts it where it is written.

With `isSidesOnly`, for the `style` prop and the steps of an animation (`nativeSides` of the plugin), only the keys
are changed and the marked values read: no value is flipped.

## Why it exists

React Native mirrors rows, alignment and the start and end forms under the `direction` style, so flipping those here
would flip them twice. This file is the one place that lists the values that are flipped for it. `index.ts` gives it as the `native` member of `rtl()`, which the React Native binding calls.

## The logic

```mermaid
flowchart TD
  given["a native style"] --> each["each key"]
  each --> dirvalue{"a dir() or keep() value?"}
  dirvalue -->|"yes, textAlign that the platform swaps, rtl"| swapped["the side or the value, left and right swapped"]
  swapped --> out
  dirvalue -->|yes| side["dir: the side of the direction, no side: the key is removed; keep: its value"]
  dirvalue -->|no| rtl{"direction is rtl, and the key is one of the five whose value is flipped, with its switch on, and not isSidesOnly, and not a textAlign that the platform swaps?"}
  rtl -->|yes| flip["the flip of the key"]
  rtl -->|no| keep["the key as it is"]
  side --> list{"the key transform, a list with a marked value in an item or in its translate?"}
  flip --> list
  keep --> list
  list -->|yes| items["each such item: sides picked, a key with no side left out (0 in translate), an empty item removed, an empty list removes transform"]
  items --> out
  side --> out["the key turned to a start or an end when it names a side, rtl, with switches"]
  flip --> out
  keep --> out
  out --> copy["a copy, made on the first change; of two values for one key the later is last"]
  out --> same["the same object when nothing changed"]
```

## What it guarantees

- The value of a side is never changed, only its key. `flexDirection`, alignment and the start and end forms come back as given.
- Of two keys that come to one (`marginLeft` and `marginStart`), the later wins and is written last, as in the style.
- A value that `dir()` or `keep()` gave ends where it is written: it is never flipped, but for `textAlign` against the swap of the platform. A key is handled once, as that value. In a `transform`
  list the flip runs first, over the style as written, where it leaves a marked value as it is (`negate` reads
  numbers and strings only); the sides are picked after. So the other items are flipped as before. A list
  that `keep()` or `dir()` gave is not flipped, and the marked values inside it are resolved.
- No item of a `transform` list comes out empty, which React Native rejects. A list left with no item removes
  `transform`, as a side left out removes any key, so an earlier `transform` of the element shows through.
- `translate` is read by place, so a side left out there is `0`, the translation that moves nothing.
- Without `switches` no key is turned, nothing is flipped and only those two values are resolved: that is the `native` of the
  handlers that `dir()` and `keep()` carry, which the React Native binding calls when no plugin has one.
- The same object comes back when nothing changed, so a registered style stays one object.
- A zero stays a zero (`0 - 0`, not `-0`).
- A string length is negated by its sign: `'10%'` is `'-10%'`, `'-10%'` is `'10%'`, `'+10%'` is `'-10%'`.
  A `var()` never reaches it: the platform has no custom properties.
- A value of an unexpected shape (a number where an object goes, a list entry that is not an object, a
  string that is no length) stays as it is.

## Decisions

- Marked values are recognised by their shape (`mark: 'dir'` or `'keep'` and `values`), because the core exports no test
  for them; the cost is that an object of that very shape is taken for one.
- One switch for each flip, the names the web has: `translateX`, `boxShadow` (for `shadowOffset` too),
  `textShadow`, `textAlign`.
- The `style` prop is given keys only. A component of an app that takes a resolved style and passes it on as the prop
  would have its `transform` flipped back; a key that was turned is a start or an end, which a second run leaves.
- `isAlignMirrored` left out is false, so that a caller that does not know it gets the flip of a `TextInput`.
- The switch `textAlign` turns off the flip of a `TextInput` only: the swap of the platform cannot be turned off.

## Limits

- A style resolved for one direction and used under the other keeps the sides of the first.
- A side of `dir()` is written as given: no unit conversion, so write the native value (`2`, not `'2rem'`).
- The `translate` of a `transform` list is read as `[x, y]` only; a string `translate` is not flipped.
