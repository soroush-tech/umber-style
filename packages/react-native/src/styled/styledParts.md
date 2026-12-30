# styledParts.ts

## What it does

The small types and pure helpers that `styled.ts` shares with itself: the shapes of a style result, a function
style and a press (`StyleResult`, `StyleFunction`, `PressState`, `OwnStyle`), the `Kind` of one style of a
component, the name a component is known by, whether a
style animates, `joinItems`, and the window state a render reads when it has queries. Also the pieces of a
render that need no closure: `addFound` (the states and attributes the function styles named, after those of the
object styles), `toEntries` (a list of styles flattened without the empty ones), `isForwarded` `pickProps` (which
props reach the element), `givePointerEvents` (the `pointerEvents` prop from the style), `warnAboutUnheldStates` (the
development warning for a state a render does not listen for), and the parts objects `StateRender` and `PlainRender` that the two ends of a render are given.

## Why it exists

`styled.ts` is the one place that decides what a component renders, and a file of that size is hard to read
(the limit of the source layout is about 500 lines). These parts need no closure of `createStyled`, so they sit
here; the decisions stay in `styled.ts`. It is read by `styled.ts` only.

## The logic

```mermaid
flowchart LR
  styled["styled.ts: createStyled"] --> kinds["Kind: how a style is resolved"]
  styled --> names["readComponentName: the name the warnings use"]
  styled --> moving["isMovingStyle: does a style animate (needs motion)"]
  styled --> join["joinItems: queries and states, each once, in order"]
  styled --> reader["readsText, providesText: does the base read the text scope, does the component provide it"]
  styled --> render["addFound, toEntries, isForwarded, pickProps: the props, states and entries of one render"]
  styled --> win["readStateFor: the window now, only when there are queries"]
```

## `pointerEvents` as a prop

The web build of an app translates `'box-none'` and `'box-only'` in a registered style and in the prop only;
an unregistered style is written inline, where they are not CSS. `givePointerEvents` reads the last value the
`style` list holds and, when it is one of the two and the element has no `pointerEvents` prop, sets the prop.
The other values are CSS, so they work inline. It runs on every platform, since on a phone the prop says what
the style says. The style keeps the key: a component that passes on only `style` would lose it otherwise.
A `style` that is a function (a `Pressable` that follows its press) is not read: its value is not known when
the element is made.

```mermaid
flowchart TD
  s["style of the element"] --> q{"a list, and no pointerEvents prop?"}
  q -->|"no"| same["the props as they are"]
  q -->|"yes"| last["the last pointerEvents of the list"]
  last --> v{"box-none or box-only?"}
  v -->|"no"| same
  v -->|"yes"| prop["the pointerEvents prop"]
```

## What it guarantees

- It holds no state and no logic beyond what each function says.
