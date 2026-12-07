# animateValue.ts

## What it does

Animates a `styleValue` (or a derived value) on the frame loop: each frame of the `update` step it moves
a clock on, reads the timing with `progressAt`, shapes it with the easing, and sets the value to what the
keyframes hold there. It is the value side of `animate()`.

## The model

- **It starts and completes through the control of the value** (`readStyleValueControl`), so
  `isAnimating()`, `animationStart` and `animationComplete` work, and the one animation of a value at a time
  holds: another `animate`, or `jump`, calls the stopper, which is this file's `halt`. `stop()` goes the same
  way, through `value.jump(value.get())`: the value forgets the animation and the stopper runs, with no
  completion and no change of the number.
- **Keyframes.** A single target means `[what the value holds now, target]`; a list is all of them, the
  first the start. A number or percentage value reads numbers and percentages as numbers (`'40%'` is 40).
  A value of text takes text, and every pair is mixed once up front (`mix(a, b, 0)`), so text that cannot
  be mixed is a `TypeError` at the call and never in a frame. `offsets` default to evenly spaced; a
  segment between two equal offsets is a jump. The easing is the one of the iteration (as in the
  browser's timing), applied before the keyframes are read, so an easing that overshoots extends the
  first or last segment.
- **The clock.** `time` grows by `delta * speed` each frame (the frame loop caps `delta` at 40 ms, so a
  hidden tab does not skip the animation). Reaching `endTime` forwards, or 0 backwards, renders the final
  state and completes. The first frame after idle counts as 1000 / 60 ms, as for `springValue`.
- **Fill.** A value keeps its end. The delay before the start leaves the value alone unless the fill is
  `backwards` or `both`; a run backwards that ends in its delay shows the first keyframe.
- **Controls.** `pause` leaves the animation active (`isAnimating()` stays true) and only takes the tick
  out of the loop; `play` after a completion starts again from 0. `time` set while active renders at once,
  and past the end completes. Set while not active it only stores the number: an animation that ended does
  not write to a value that something else may drive now. `complete` of one that is not active is nothing.
- **`stop()` resets `time` to 0.** The value stays where it was.

```mermaid
flowchart TD
  entry["animateValue(value, control, to, options)"] --> kf["readKeyframes, readShape"]
  kf --> play["play: control.start(halt), frame.update(tick, kept alive)"]
  play --> tick["tick: time += delta * speed"]
  tick --> adv{"past the end of the clock?"}
  adv -->|no| rend["render: progressAt, easing, sample, set"]
  adv -->|yes| last["render the final state, control.complete, settle finished"]
  jumpv["jump or another animate"] --> halt["halt: leave the loop, settle finished, no completion"]
  stopc["stop()"] --> jumpv
```
