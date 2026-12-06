# transition.ts

## What it does

`transition()` returns the `transition` shorthand as a style object, `{ transition: 'opacity 300ms ease' }`,
and `transitions()` joins several into one list.

## The model

The shorthand is written in one fixed order, `<property> <duration> <easing> [<delay>] [allow-discrete]`,
so the two times cannot be mistaken for each other. The first time is the duration and the second the
delay, which is why the easing always sits between them.

- The delay is left out when it is 0; a token (`var(--wait)`) is always written, since its value is
  not known here.
- The behavior is written only as `allow-discrete`; `normal` is the default of CSS.
- The property defaults to `all` and the easing to `ease`, the defaults of CSS; the duration is
  required, because a transition with no duration does not run.
- A number is milliseconds and a string is written as given (`formatTime`).

```mermaid
flowchart LR
  opts["options"] --> base["property, duration, easing"] --> d{"delay is 0?"}
  d -->|no| delay["+ delay"] --> b
  d -->|yes| b{"allow-discrete?"}
  b -->|yes| disc["+ allow-discrete"] --> out["{ transition }"]
  b -->|no| out
  out --> many["transitions([...]): join with ', '"]
```
