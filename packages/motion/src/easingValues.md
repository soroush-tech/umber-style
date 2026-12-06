# easingValues.ts

## What it does

The public, style-facing way to make an easing: functions that return the CSS string of the
timing-function property (`cubicBezier`, `steps`, `linear`, `spring`, `bounce`, `wiggle`, `overshoot`),
and `hold`, which already is one. Each is `toCss` of the matching `Easing`, so the string is the same
one the studio writes for the same description.

## The model

An easing value is a **CSS string**, not an object and not a function: it goes into a style as it is,
the class cache writes it into a rule unchanged, and a test compares it as text.

The four physics constructors sample a curve, which is work, so every constructor is **memoised per
arguments**: the same call returns the same string, and the work is done once. The cache is a plain
`Map` keyed by the arguments and is never emptied; an application uses a handful of easings, so it
stays small. A call that throws (`linear` with fewer than two stops) leaves nothing in it.

`linear` takes numbers (their inputs spread evenly by the rule of CSS), or `{ value, at }` with `at` a
fraction of the segment (0..1, as in the `Easing` model, not a percentage); the two can be mixed.

```mermaid
flowchart LR
  given["cubicBezier, steps, linear, spring, ..."] --> key["key from the arguments"]
  key --> hit{"in the memo?"}
  hit -->|yes| css
  hit -->|no| build["the Easing description"] --> toCss["toCss"] --> store["memo"] --> css["CSS string"]
```
