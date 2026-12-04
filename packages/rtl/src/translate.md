# translate.ts

## What it does

`flipTranslate(value)` writes a `transform` value for the other side: the argument of each `translateX()`
and the first argument of each `translate()` and `translate3d()` take the other sign (`negateLength` of
`values.ts`). The other functions of the list stay as they are. `flipTranslateProperty(value)` does the same
for the `translate` property: its first value takes the other sign, `none` and the CSS-wide keywords stay.

## Why it exists

An element moved to the right in left-to-right moves to the left in right-to-left. The horizontal part of a
translation is the one that mirrors; the vertical part does not.

## The logic

```mermaid
flowchart TD
  value["value"] --> words["mapWords (values.ts): each function of the list"]
  words --> name{"named translateX, translate or translate3d (any case), ending with ')'?"}
  name -->|no| same["the word"]
  name -->|yes| inner["splitWords of what is between the parentheses"]
  inner --> empty{"no argument?"}
  empty -->|yes| same
  empty -->|no| negate["negateLength of the first argument; the rest and the spacing as they were"]
```

## What it guarantees

- `translateY()` and the second argument of `translate()` never change.
- A `var()` argument, with or without a fallback, is negated as `calc(-1 * var(--x))`; so is a `var()` as
  the first value of the `translate` property.

## Limits

- `rotate()`, `skewX()` and `matrix()` are not flipped.
