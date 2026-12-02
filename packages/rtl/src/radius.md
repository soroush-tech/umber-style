# radius.ts

## What it does

`flipRadius(value)` writes a `border-radius` value for the other side: each corner takes the radius of
its mirror (top-left and top-right, bottom-left and bottom-right), on each axis of the `a / b` form on its
own.

## Why it exists

The corners of `border-radius` are given by position, in four short forms; mirroring them is not a swap of
two positions as it is for four sides.

## The logic

```mermaid
flowchart TD
  value["value"] --> split["splitWords (values.ts)"]
  split --> imp["a last !important set aside"]
  imp --> slash{"a gap with a slash?"}
  slash -->|yes| twoAxes["horizontal radii before it, vertical after"]
  slash -->|no| oneAxis["one axis"]
  twoAxes --> mirror["mirrorCorners on each axis"]
  oneAxis --> mirror
  mirror --> count{"how many radii"}
  count -->|1| keep["the same"]
  count -->|2| two["b a"]
  count -->|3| three["b a b c: the bottom-left of three values was the top-right"]
  count -->|4| four["b a d c"]
  keep --> changed{"any axis changed?"}
  two --> changed
  three --> changed
  four --> changed
  changed -->|no| same["the value as it was written"]
  changed -->|yes| text["the axes joined with ' / ', words with one space, then !important"]
```

## What it guarantees

- A value whose corners are their own mirrors (`5px`, `50% 50%`, `10px / 20px`) is returned as it was
  written, spacing and all.
- Three values become four: the corner that CSS copies from the top-right is written out, as it no longer
  copies the right one.

## Decisions

- A value that changes is written again with one space between its words, not with its own spacing: three
  values become four, so the gaps of the value no longer fit.

## Limits

- A radius held in a `var()` that names several corners is one word, and is not flipped.
