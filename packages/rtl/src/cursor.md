# cursor.ts

## What it does

`flipCursor(value)` points each resize cursor of one side to the other side: `e-resize` and `w-resize`,
`ne-resize` and `nw-resize`, `se-resize` and `sw-resize`, `nesw-resize` and `nwse-resize` swap. Every other word stays.

## Why it exists

A handle that resizes from the right edge in left-to-right resizes from the left edge in right-to-left,
and its cursor must point there.

## The logic

```mermaid
flowchart LR
  value["value"] --> words["mapWords (values.ts)"]
  words --> known{"the word is a key of MIRRORED?"}
  known -->|yes| other["the keyword of the other side"]
  known -->|no| same["the word"]
```

## The data

`MIRRORED` holds the eight keywords, each with its mirror. It is read with `Object.hasOwn`, so a word such as
`toString` is not taken for a key.

## What it guarantees

- The images of a cursor list (`url(grab.cur) 3 5, e-resize`) and their positions stay; only the keyword
  changes.

## Limits

- `n-resize`, `s-resize`, `ns-resize` and `ew-resize` stay: they have no side, or both.
