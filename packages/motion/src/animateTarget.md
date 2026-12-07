# animateTarget.ts

## What it does

Decides what one target of `animate()` is, checks the options, and hands it to the path that runs it.
Both the entry `animate()` and the segments of a sequence go through it.

## The model

- **A value is whatever `styleValue` made.** `readStyleValueControl(target)` answers for it (a weak map,
  so `undefined` for anything that is not an object). Anything else is taken for an element: it is run
  through its own `animate` when it has one.
- **Nothing to run on is not an error.** A value where there are no frames (`hasFrames()`, a server) and
  a target with no `animate` (a server, an old test DOM, a `null` that a ref has not filled yet) do
  nothing and give controls that are done. A server that renders a component must not throw or hang on
  an animation that only the browser can run.
- **The options are checked first**, before either path starts anything.

```mermaid
flowchart TD
  entry["animateTarget(target, to, options)"] --> chk["checkAnimateOptions"]
  chk --> isv{"has the control of a styleValue?"}
  isv -->|yes| fr{"hasFrames()?"}
  fr -->|yes| val["animateValue"]
  fr -->|no| doneC["finished controls"]
  isv -->|no| el{"has animate()?"}
  el -->|yes| elem["animateElement"]
  el -->|no| doneC
```
