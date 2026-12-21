# repeatedStyled.ts

## What it does

`createRepeatWatch(warn, now?)` makes the function a styler calls for each styled component it makes, with the
label and the styles. It keeps the times at which each component (the label and the text of its styles: a function
by its source, an object by its JSON) was made, and warns through `warn` when `REPEAT_LIMIT` (3) of them fall within
`REPEAT_SPAN` (1000 ms). It is for development only: the engine makes it only with the development checks on, and
React Native's binding only in a development build.

## Why it exists

`styled(...)` called inside a component's render makes a new component and a new styler on every render: the
framework mounts the element again, and the style work starts over with an empty input memo (#254). The lint rule
`no-styled-in-render` catches it where the plugin runs; this is for an app that does not run it (#266).

## The logic

```mermaid
flowchart TD
  made["a styled component is made: label, styles"] --> key["key: label and the text of each style"]
  key --> recent["the times of this key within the span, and now"]
  recent --> limit{"REPEAT_LIMIT or more?"}
  limit -->|"no"| quiet["nothing"]
  limit -->|"yes"| warn["warn(key, message): the warner says it once for the key"]
```

## What it guarantees

- A component made once (module scope, `useMemo`) never reaches the limit, so it never warns.
- It warns once for each component: the key is the same on each later call, and the warner of the engine keeps a
  set of keys.
- It is a heuristic: it cannot tell a render from a loop that makes the same component three times on purpose,
  and a component made inside a render that renders less than three times a second is not seen.
- It reads no style value but through `String` and `JSON.stringify`, which it guards: a style that cannot be written
  as JSON counts as empty.

## Decisions

- The key is the text of the styles, not their identity: a function made in a render is a new function each time.
- The limit and the span are fixed, with no option: one more option for a development check would be one more
  thing to explain.
