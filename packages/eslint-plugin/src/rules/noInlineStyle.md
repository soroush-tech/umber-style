# noInlineStyle.ts

## What it does

`no-inline-style` reports a `style` attribute on a plain element of JSX, whatever its value: `<div
style={{ width: 1 }}>`, `<span style={x}>`, `<svg style="...">`. The message says to write the style as a
styled component or a sheet entry, which the engine turns into a class. In `strict` only, and not in the
oxlint preset (add `umber-style/no-inline-style` to `rules`). No fix: what the style becomes (a component,
a sheet, a prop) is for the author.

## Why it exists

The engine never renders a `style` attribute on the web, and an app that keeps the same rule has a
linter for it. Inline styles also cannot use the theme, media queries or states, and they skip the
class cache. It is `strict` and not `recommended` because many apps have a place where an inline style is
right (a value from a third-party library, a one-off position).

```mermaid
flowchart TD
  open["JSX opening element"] --> name{"a plain lowercase name: div, span, svg?"}
  name -->|"no: Box, Box.Inner, a namespace"| keep["left alone: the style prop of a component is its own API"]
  name -->|yes| attr{"an attribute named style?"}
  attr -->|no| keep
  attr -->|yes| report["report the attribute"]
```

## Decisions

- **A plain element is a lowercase name.** `<Box style>` and `<Box.Inner style>` are components, and the
  `style` prop of a styled component takes sheet entries and objects and merges them into a class.
- **Any value.** A string, an object, a name: all become an attribute.
- **Not covered:** `element.style.x = ...`, `setAttribute('style', ...)`, a `style` in a spread
  (`{...props}`) and a component that passes its `style` to a plain element. The rule reads one tag.
