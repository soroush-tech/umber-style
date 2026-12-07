# animateElement.ts

## What it does

Runs the browser's own animation of an element for `animate(element, keyframes, options)`: it converts
the options of motion into the timing of `element.animate` and maps the controls onto the `Animation` it
returns.

## The model

- **The browser does the work.** Nothing here ticks or reads a clock. Milliseconds go in as they are; an
  easing description goes in as its CSS text (`toCss`) and an easing string as it is, since an easing
  value is already CSS.
- **It never calls `commitStyles()` and never writes a `style` attribute.** The end state is the class
  of the element. `fill` is passed only when given (an `undefined` member of the timing is the browser's
  default), so the API's own default holds.
- **The controls are the animation's:** `play`, `pause`, `cancel` (`stop`), `finish` (`complete`),
  `currentTime` (`time`, 0 when the browser reports none) and `playbackRate` (`speed`). `complete()` of
  endless iterations is a `RangeError` before the browser's own `InvalidStateError`, so it reads the same
  as for a value.
- **`finished` settles once and never rejects.** The animation's own promise rejects on a cancel; this one
  is that promise with both outcomes turned into a resolution. A later `play()` after a stop makes the
  browser a new `finished`, which is not followed.
- **The caller checked** the options and that `element.animate` exists (`animateTarget.ts`).

```mermaid
flowchart TD
  entry["animateElement(element, keyframes, options)"] --> timing["timing: ms as they are, easing as CSS text"]
  timing --> run["element.animate(keyframes, timing)"]
  run --> ctl["controls over the Animation"]
  ctl --> fin["finished: resolves on finish and on cancel"]
```
