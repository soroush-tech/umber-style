# followValue.ts

## What it does

`followValue(source, { duration, easing })` makes a `styleValue` that follows another value with a
transition: each time the source changes, it travels from where it is to the new number in `duration`
milliseconds along `easing`. It is built on the animation hooks of `styleValue`, like `springValue`.

## The model

- **A transition has a start, an end and an elapsed time.** The start is the number the value holds
  when the source changes, the end is the source's number. Each frame adds the frame's `delta` to the
  elapsed time and writes `from + (to - from) * evaluate(easing, elapsed / duration)`. The last frame
  writes the end itself, so it ends exactly on it, and the animation completes.
- **A change in flight restarts from the current number.** It resets start, end and elapsed time; it
  does not start a new animation (one `animationStart` for a run of changes), and nothing jumps, because
  the new start is the number the value shows.
- **The easing is `evaluate`'s**: a description or CSS text, so a spring or an overshoot overshoots the
  end during the way. A duration of 0 writes the end on the first frame.
- **Time is the sum of the deltas**, not a timestamp: the same clock as the spring, capped at 40 ms per
  frame, so a tab that was hidden does not skip the transition.
- **`jump` cuts it** (the stopper takes the frame function out of the loop, no completion). A
  duration that is not 0 or more is a `RangeError`. On a server there are no frames and the value
  stays where it is.
- A source is a value only: a number to follow has no use here, because nothing could change it.

The value is numeric: its source is a number or a percentage, never a text value (a colour has nothing to
spring between), and it takes no text.

```mermaid
flowchart TD
  make["followValue(source, options)"] --> listen["listen to the change of source"]
  listen --> chg["source changes: from = value, to = source, elapsed = 0"]
  chg --> flying{"animating?"}
  flying -->|yes| nothing["the running tick takes the new numbers"]
  flying -->|no| start["control.start, frame.update(tick, kept alive)"]
  start --> tick["tick: elapsed += delta"]
  nothing --> tick
  tick --> over{"elapsed >= duration?"}
  over -->|no| write["write from + (to - from) * evaluate(easing, t)"]
  over -->|yes| done["write to, leave the loop, complete"]
```
