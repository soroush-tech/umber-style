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
  - With no colour word and two numbers or more, a `var()` first or last in the shadow is the colour
    (`var(--c) 2px 2px`, `0 3px 5px var(--shadow)`): it is skipped, and the shadow flips as it did before.
  - Otherwise (`var(--w) var(--h)`, `var(--c) var(--w) 0 0`) the first `var()` that is not an end is the
    offset, or the first one when no number makes the ends colours.
- A `var()` is negated as `calc(-1 * var(--w))`, the rule of `negateLength`.

## Limits

- A shadow with no colour word and two numbers or more, whose horizontal offset is a `var()` written first
  (`var(--x) 0 0`), is read as having a `var()` colour: it is not flipped. Write the colour, or the
  offset as `calc(var(--x))`.
