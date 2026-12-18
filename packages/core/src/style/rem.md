# rem.ts

## What it does

`rem(n)`: a number as a length in `rem` (`rem(1.5)` is `'1.5rem'`), typed as `SharedRem`, the text that a
strict shared style takes for a length. It is the web half of the helper of that name; the React Native
binding has its own `rem`, which gives the number of pixels.

## Why it exists

Components of the design system take lengths in `rem` as props (a sidebar's width). On the web a `rem` is
text, on React Native a number, and a strict shared style takes neither a `px` nor a `calc`. One helper
with one name gives the author a value both platforms accept: `rem(14)` in a shared style is `'14rem'` in
the rule of the web and 224 on React Native (#219).

## The logic

```mermaid
flowchart TD
  start["rem(value)"] --> num{"a number?"}
  num -->|no| type["throw TypeError"]
  num -->|yes| fin{"finite?"}
  fin -->|no| range["throw RangeError"]
  fin -->|yes| out["return `${value}rem`"]
```

## Decisions

- A value that is not a number is a `TypeError` and one that is not finite a `RangeError`, as the helpers
  of `calc.ts` reject bad input.
- No rounding: the text is the number as JavaScript writes it, so `rem(0.1 * 3)` keeps its float noise.
  The author passes the number they mean.
- The value is not computed with the `remBase`: a browser does that. Only React Native needs the base.
