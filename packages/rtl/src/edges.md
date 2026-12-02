# edges.ts

## What it does

`flipEdge(property)` names the property of the other side: each part of the hyphenated name that is
`left` becomes `right`, and each that is `right` becomes `left` (`margin-left` to `margin-right`,
`border-top-left-radius` to `border-top-right-radius`).

## Why it exists

Most of what flips for right-to-left is a property named for a side: the margins, the paddings, `left`
and `right`, the borders and the corners. One rename covers them all; `index.ts` decides which properties
it is given (the table of `RULES`) and under which switch.

## The logic

```mermaid
flowchart LR
  name["property"] --> parts["split at '-'"]
  parts --> each{"each part"}
  each -->|left| right["right"]
  each -->|right| left["left"]
  each -->|other| same["the part"]
  right --> joined["join with '-'"]
  left --> joined
  same --> joined
```

## What it guarantees

- A part is changed only when it is exactly `left` or `right`: `leftover` stays, and so does every
  logical name (`margin-inline-start`, `border-start-end-radius`), which has no such part.
- The result is always a physical property of the same kind as the input.

## Decisions

- The rename works on the parts of the name rather than on a list of pairs: the list of properties is in
  `index.ts`, once, and this file cannot name a property that the table does not hold.

## Limits

- It renames any name it is given; the properties it is given are those of `RULES` in `index.ts`.
