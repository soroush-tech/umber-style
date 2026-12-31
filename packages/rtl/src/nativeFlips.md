# nativeFlips.ts

## What it does

`transformNativeStyle(style, direction, switches)` is the work of `rtl()` on React Native: it takes one
native style and gives the style for a direction. A `dir()` value is replaced by its side of that direction
(a side left out removes the key), and a `keep()` value by the value it holds, at a top-level key and in the items of a `transform` list. Under `rtl`, the four keys that the platform does not mirror are flipped:
the `translateX` of `transform` (a list of `{ translateX }` and `{ translate: [x, y] }`, or a string, which
`translate.ts` flips), the width of `shadowOffset` and of `textShadowOffset`, and `left`/`right` of
`textAlign`.

## Why it exists

React Native mirrors layout itself under the `direction` style (margins, padding, `left`/`right`, borders,
`row`), so flipping those here would flip them twice. What it does not mirror is a small, fixed set of keys,
and this file is the one place that lists it. `index.ts` gives it as the `native` member of `rtl()`, which the React Native binding calls.

## The logic

```mermaid
flowchart TD
  given["a native style"] --> each["each key"]
  each --> dirvalue{"a dir() or keep() value?"}
  dirvalue -->|yes| side["dir: the side of the direction, no side: the key is removed; keep: its value"]
  dirvalue -->|no| rtl{"direction is rtl, and the key is one of the four, with its switch on?"}
  rtl -->|yes| flip["the flip of the key"]
  rtl -->|no| keep["the key as it is"]
  side --> list{"the key transform, a list with a marked value in an item or in its translate?"}
  flip --> list
  keep --> list
  list -->|yes| items["each such item: sides picked, a key with no side left out (0 in translate), an empty item removed, an empty list removes transform"]
  items --> out
  side --> out["a copy, made on the first change"]
  flip --> out
  keep --> same["the same object when nothing changed"]
```

## What it guarantees

- Layout keys are never read: margins, padding, `left`, `right`, borders, `flexDirection` come back as given.
- A value that `dir()` or `keep()` gave is never flipped: a key is handled once, as that value. In a `transform`
  list the flip runs first, over the style as written, where it leaves a marked value as it is (`negate` reads
  numbers and strings only); the sides are picked after. So the other items are flipped as before. A list
  that `keep()` or `dir()` gave is not flipped, and the marked values inside it are resolved.
- No item of a `transform` list comes out empty, which React Native rejects. A list left with no item removes
  `transform`, as a side left out removes any key, so an earlier `transform` of the element shows through.
- `translate` is read by place, so a side left out there is `0`, the translation that moves nothing.
- Without `switches` nothing is flipped and only those two values are resolved: that is the `native` of the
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
- One switch for each flip, the names the web has: `translateX`, `boxShadow` (for `shadowOffset`),
  `textShadow`, `textAlign`.

## Limits

- A side of `dir()` is written as given: no unit conversion, so write the native value (`2`, not `'2rem'`).
- The `translate` of a `transform` list is read as `[x, y]` only; a string `translate` is not flipped.
