# Direction.ts

## What it does

`createDirection(styled)` returns `Direction`: `<Direction dir="ltr">...</Direction>` renders its slot in a
`div` with that `dir` attribute, for a nested area of the other direction than the page, or the whole app. The
wrapper has the class of a styled component of the default style whose style is `display: contents`. The
entry (`index.ts`) calls it with the `styled` of its default style and exports the result.

## Why it exists

As in React (`packages/react/src/styled/Direction.md`): `:dir()` reads the `dir` of the nearest element that
has one, so an area of the other direction needs an element of its own with it, and nothing more. It is in the
binding, under the same name in each one, so that the plugin package `@umber-style/rtl` knows no framework.

`DirectionProps` is the type of its props (`{ readonly dir: 'ltr' | 'rtl' }`), exported from the entry as the React and React Native bindings export theirs (#119); the `dir` prop of the component is typed from it.

The `styled` it takes is typed `Styled<ThemeRefs<Theme>>`, as the default style's is (#11).

## The logic

```mermaid
flowchart LR
  entry["index.ts: createDirection(styled of the default style)"] --> wrapper["Wrapper: styled('div', name Direction), display: contents"]
  props["Direction with dir"] --> element["h(Wrapper, dir, slots)"]
  wrapper --> element
```

## What it guarantees

- No `style` attribute, and nothing provided or injected.

## Decisions

- A factory over `styled`, because the file cannot import the entry and the wrapper must be made through the
  default style that the entry holds, to take its prefix and cache.

## Limits

- The wrapper is a `div`.
- Run in jsdom only (`Direction.test.ts`), not in a Vue fixture app.
