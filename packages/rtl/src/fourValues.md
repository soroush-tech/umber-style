# fourValues.ts

## What it does

`flipFourValues(value)` writes a shorthand of the four sides for the other side: of four values (top,
right, bottom, left) the second and the fourth swap places. `index.ts` uses it for `margin`, `padding`, `inset`,
`border-width`, `border-color` and `border-style`.

## Why it exists

A four-value shorthand names the right side and the left side by position. With one, two or three values
CSS gives the left side the value of the right one, so they are symmetric already and nothing changes.

## The logic

```mermaid
flowchart TD
  value["value"] --> split["splitWords (values.ts)"]
  split --> count{"four words, not counting a last !important?"}
  count -->|no| same["the value as it was"]
  count -->|yes| swap["top, left, bottom, right, then !important"]
  swap --> join["joinWords: the gaps as they were"]
```

## What it guarantees

- A function or a reference is one value: `var(--a) rgb(1 2 3) calc(1px + 2px) #abc` has four.
- The spacing between the values stays as it was written.

## Limits

- A value that holds the four sides in one `var()` is one word, and is not flipped.
