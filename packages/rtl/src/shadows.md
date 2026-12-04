# shadows.ts

## What it does

`flipShadow(value)` writes a `box-shadow` or `text-shadow` value for the other side: in each shadow of the
list, the first length, which is its horizontal offset, takes the other sign (`negateLength` of
`values.ts`). The offset is a number, a math function or a `var()`, with or without a fallback.

## Why it exists

A shadow cast to the right in left-to-right is cast to the left in right-to-left. The vertical offset, the
blur, the spread, the colour and `inset` stay. Theme tokens are CSS variables, so an offset is often a
bare `var()` (`inset var(--w) 0 0 red`).

## The logic

```mermaid
flowchart TD
  value["value"] --> split["splitWords (values.ts)"]
  split --> group["groupShadows: a comma before a word starts the next shadow"]
  group --> each["each shadow: its words without inset"]
  each --> count{"how many numbers and var()s, and is a colour word written?"}
  count --> pick["offsetIndex: the first number or math function, or a var() that may be a length"]
  pick --> found{"found?"}
  found -->|yes| negate["negateLength of that word"]
  found -->|no| same["the shadow as it was"]
  negate --> join["joinWords: the gaps as they were"]
  same --> join
```

## What it guarantees

- Only one word of each shadow changes: its horizontal offset, wherever the colour and `inset` are written.
- A shadow with no length (`none`, a `var()` that holds it all) stays as it was.
- A zero offset stays a zero.
- A number, a math function and a `calc()` flip as before; only a `var()` offset is new.

## Decisions

- A `var()` may hold the colour as well as a length, so it is read as the offset by position and count:
  - With fewer than two lengths in the shadow (numbers, math functions and `var()`s together) no `var()`
    is a length, so `var(--elevation)` and `var(--elevation) red` stay whole.
  - With a colour word written (`red`, `#fff`, `rgb()`), every `var()` is a length: `inset var(--w) 0 0
    red` is flipped on `var(--w)`.
  - With no colour word and three lengths or more (`colorIndex`), the colour is a `var()` at the end of
    the shadow, its usual place, else a `var()` at the start: `inset var(--w) 0 0 var(--c)` flips `var(--w)`
    (a theme gives both as variables), `var(--c) 2px 2px` keeps `var(--c)` and flips `2px`.
  - The offset is the first length that is not the colour, when two lengths remain (`var(--w) var(--h)`
    flips `var(--w)`).
- A `var()` is negated as `calc(-1 * var(--w))`, the rule of `negateLength`.

## Limits

- A shadow with no colour word and two numbers or more, whose horizontal offset is a `var()` written first
  (`var(--x) 0 0`) and does not end in a `var()`, is read as having its `var()` colour first: it is not
  flipped. Write the colour, or the
  offset as `calc(var(--x))`.
