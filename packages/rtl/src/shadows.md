# shadows.ts

## What it does

`flipShadow(value)` writes a `box-shadow` or `text-shadow` value for the other side: in each shadow of the
list, the first length, which is its horizontal offset, takes the other sign (`negateLength` of
`values.ts`).

## Why it exists

A shadow cast to the right in left-to-right is cast to the left in right-to-left. The vertical offset, the
blur, the spread, the colour and `inset` stay.

## The logic

```mermaid
flowchart TD
  value["value"] --> split["splitWords (values.ts)"]
  split --> each["each word, in order"]
  each --> comma{"a comma before it?"}
  comma -->|yes| reset["a new shadow: no offset flipped yet"]
  comma -->|no| check
  reset --> check{"no offset flipped yet in this shadow, and isLength?"}
  check -->|yes| negate["negateLength; the offset of this shadow is flipped"]
  check -->|no| same["the word"]
  negate --> join["joinWords: the gaps as they were"]
  same --> join
```

## What it guarantees

- Only the first length of each shadow changes, wherever the colour and `inset` are written.
- A shadow with no length (`none`, a `var()` that holds it all) stays as it was.
- A zero offset stays a zero.

## Decisions

- The horizontal offset is the first number or math function of a shadow. A `var()` is not counted: it
  may be the colour as well as an offset, and taking a colour for the offset would write an invalid
  value.

## Limits

- An offset written as a bare `var()` is not read as the offset: the next number is taken for it
  (`var(--x) 2px red` becomes `var(--x) -2px red`). Write such an offset as `calc(var(--x))`.
