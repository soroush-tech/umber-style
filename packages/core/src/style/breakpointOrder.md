# breakpointOrder.ts

## What it does

Puts the width blocks among the keys of one style in the order that lets the widest match win.
`readBreakpoint(key)` says whether a key is a breakpoint block (an at-rule whose only condition is one
lower or upper bound of the width) and, if so, its group, its bound and its width in pixels.
`orderBreakpoints(keys)` returns the keys with those blocks reassigned within the places they hold.

## Why it exists

The blocks of a class are written in the order the styles first name them (`mergeStyles` keeps a block's
first place, issue 146). A mobile-first style whose wide block is named first (a component that wraps
another names its blocks after the wrapped one's) was written `1200`, `600`, `840`, so at 1440px the 600
and 840 blocks, being later with the same specificity, overrode the 1200 one (issue 161). The order of
at-rules is the order of the CSS, so the fix is in the order they are written, not in who names them.
One helper, so the web compiler (`serialize.ts`) and the React Native merge (`toNativeStyle.ts`, through
`@umber-style/core/internal`) order the same blocks the same way.

## The logic

```mermaid
flowchart TD
  keys["orderBreakpoints(keys)"] --> each["for each key, with its place"]
  each --> read["readBreakpoint(key)"]
  read --> at{"@media or @container?"}
  at -->|no| skip["not a block: its place is left alone"]
  at -->|yes| one{"one condition in parentheses, after an optional screen/all and, or a container name?"}
  one -->|no| skip
  one -->|yes| bound{"min-width, width >= N, N <= width, max-width, ...: a width bound in px, em or rem?"}
  bound -->|no| skip
  bound -->|yes| group["its group (at-rule and container name) and bound (lower or upper), its width in px"]
  group --> collect["places and blocks of each (bound, group)"]
  collect --> sort["stable sort: lower ascending, upper descending"]
  sort --> assign["the sorted blocks take the places in order"]
  assign --> out["the keys, or the same array when nothing moved"]
```

## The data

A `Breakpoint` is `{ group, bound, width }`. The group is `media`, `container` or `container <name>`
(lower-cased): only blocks of one group and one bound are compared. A lower bound is `min-width`,
`min-inline-size`, `width >= N`, `width > N`, `N <= width`, `N < width` (and the `inline-size` forms); an
upper bound is the `max-` and the other direction. `em` and `rem` count as 16 pixels, as the React
Native binding's default `remBase`; the order never reads the real root font size, so a binding with
another `remBase` orders by 16.

## What it guarantees

- A key that is not a block (a declaration, a selector, a `prefers-reduced-motion` block, a query of two
  conditions, a range `600px <= width < 840px`, `height`, `orientation`, a `calc()` or `var()` length,
  another unit, a media type other than `screen` or `all`) keeps its exact place.
- The places of the blocks of a group are the places they held: the blocks are only permuted among them.
- Blocks of one width keep the order given (the sort is stable).
- It returns its argument when nothing moves, so a style already in order allocates nothing more. Keys with no
  `@` among them are returned at once, with nothing made for them.
- It does not backtrack: a key is read by anchored patterns of tokens that cannot overlap (a number, an
  optional fraction, white space, an operator), and the text between the parentheses is `[^()]*`; a hostile
  key costs a pass over it.

## Decisions

- `screen and` and `all and` before the condition are read as a plain query; `print`, `not` and `only` are
  not, as they change what the block means.
- Strict `>` and `<` are ordered like `>=` and `<=`: the width where they start differs by a pixel.
- The order is made where a style is read, by key, at each level: a nested selector block has its own
  breakpoints ordered among its own siblings. A block is never moved out of its level.
- Rejected: sorting in `mergeStyles`. A merged style is not the style that is compiled for every path
  (a template, a sheet entry, a global style), and a sort there would also change what React Native reads
  when it merges. The compile is the one place every web path ends in.
