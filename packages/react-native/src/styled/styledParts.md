# styledParts.ts

## What it does

The small types and pure helpers that `styled.ts` shares with itself: the shapes of a style result, a function
style and a press (`StyleResult`, `StyleFunction`, `PressState`, `OwnStyle`), the `Kind` of one style of a
component, the order of the states in a cache key (`STATE_ORDER`), the name a component is known by, whether a
style animates, `joinItems`, and the window state a render reads when it has queries. Also the pieces of a
render that need no closure: `addFound` (the states and attributes the function styles named, after those of the
object styles), `toEntries` (a list of styles flattened without the empty ones), `isForwarded` and `pickProps` (which
props reach the element), and the parts objects `StateRender` and `PlainRender` that the two ends of a render are given.

## Why it exists

`styled.ts` is the one place that decides what a component renders, and a file of that size is hard to read
(the limit of the source layout is about 500 lines). These parts need no closure of `createStyled`, so they sit
here; the decisions stay in `styled.ts`. It is read by `styled.ts` only.

## The logic

```mermaid
flowchart LR
  styled["styled.ts: createStyled"] --> kinds["Kind, STATE_ORDER: how a style is resolved and cached"]
  styled --> names["readComponentName: the name the warnings use"]
  styled --> moving["isMovingStyle: does a style animate (needs motion)"]
  styled --> join["joinItems: queries and states, each once, in order"]
  styled --> reader["readsText, providesText: does the base read the text scope, does the component provide it"]
  styled --> render["addFound, toEntries, isForwarded, pickProps: the props, states and entries of one render"]
  styled --> win["readStateFor: the window now, only when there are queries"]
```

## What it guarantees

- It holds no state and no logic beyond what each function says.
