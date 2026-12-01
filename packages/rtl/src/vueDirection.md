# vueDirection.ts

## What it does

`Direction` of `@umber-style/rtl/vue`: `<Direction dir="ltr">...</Direction>` renders its slot in a `div` with
that `dir` attribute, for a nested area of the other direction than the page, or the whole app. The wrapper
has the class of a styled component of the default style of `@umber-style/vue`, whose style is
`display: contents`.

## Why it exists

As in React (`reactDirection.ts`): `:dir()` reads the `dir` of the nearest element that has one, so an area
of the other direction needs an element of its own with it, and nothing more.

## The logic

```mermaid
flowchart LR
  module["module load"] --> wrapper["Wrapper: styled('div', name Direction) of the Vue default style, display: contents"]
  props["Direction with dir"] --> element["h(Wrapper, dir, slots)"]
```

## What it guarantees

- No `style` attribute, and nothing provided or injected.

## Limits

- The wrapper is a `div`.
- Run in jsdom only (`vueDirection.test.ts`), not in a Vue fixture app.
