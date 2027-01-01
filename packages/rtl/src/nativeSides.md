# nativeSides.ts

## What it does

`turnKey(key, isWritten, switches)` gives the key that a value of `key` goes under when React Native lays an area
out from right to left. A key that names a side becomes the start or the end that is on the other side:
`marginLeft` is `marginStart`. With `isWritten`, for a value of `dir()` or `keep()`, it becomes the one that is on the
side it names: `marginLeft` is `marginEnd`. Any other key, and one whose switch is off, is itself.

## Why it exists

Inside an area with its own `direction`, React Native leaves the keys that name a side as they are written, and
Android draws the borders and corners of them on the other side. A start or an end it always puts on its own
side. So a start or an end says where the value goes, in every app and on both systems.

## The logic

```mermaid
flowchart TD
  key["a key under rtl"] --> side{"names a side, and its switch is on?"}
  side -->|no| same["the key"]
  side -->|yes| written{"the value of dir() or keep()?"}
  written -->|no| mirrored["Left is Start, Right is End: on the other side"]
  written -->|yes| kept["Left is End, Right is Start: on the side it names"]
```

## What it guarantees

- It is for `rtl` only: the caller (`nativeFlips.ts`) asks under `ltr` for nothing.
- The keys are margins, paddings, `left` and `right`, the widths and colours of borders, and the corners, each
  under the switch that the web has for it (`margin`, `padding`, `inset`, `border`, `borderRadius`).

## Decisions

- The key is renamed, not swapped (`marginLeft` to `marginRight`): in an app that is right to left as a whole the
  platform swaps left and right itself, and would swap it back. It swaps no start and no end.

## Limits

- Places of boxes were measured on an iPhone and an Android phone on 2027-01-01 (React Native 0.88.2), in an app that
  is left to right and in one that is right to left.
