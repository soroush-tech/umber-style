# animateOptions.ts

## What it does

The vocabulary of `animate()` and the few rules every path shares: the types of the options, of what a
value animates to, of a segment of a sequence and of the controls, plus the check of the options, the
end time they work out to, and the controls of an animation that has nothing to run on.

## The model

- **One set of options for a value and an element.** `duration` (required), `delay`, `endDelay`,
  `easing`, `iterations`, `direction` and `fill` mean what they mean in the timing model of
  `timing.ts` (`progressAt`) and in the browser's own animation, so what runs equals what was declared.
  Times are milliseconds, numbers only; the CSS text of a time (`'1s'`, a token) is for the declarative
  side, not here. `offsets` (where each keyframe sits) and `at` (where a segment starts) belong to the
  value and the sequence, and an element ignores `offsets`: its keyframes carry their own.
- **`fill` means two things.** On an element it is the browser's `fill`, and when it is not given the
  browser's default stands, so the end state is the class of the element. A value has no class to go back
  to, so it always keeps its end; `backwards` and `both` only add that its first keyframe shows during the
  delay.
- **The controls are one shape.** `play`, `pause`, `stop`, `complete`, `time`, `speed` and `finished`, the
  same for a value, an element and a sequence. There is no `then`: a thenable would be awaited by
  accident.
- **`time` is the clock of the animation, delay included.** So a sequence can give every segment the
  same `time`: each segment's start is a plain delay.
- **`finished` settles once and never rejects.** It resolves the first time the animation completes or is
  stopped (a stop from `stop()`, from another animation of the value, or from `jump`). Rejecting on a
  stop, as the browser's own promise does, would make every `await controls.finished` need a `catch`;
  telling a completion from a stop is what `animationComplete` of a value is for. Rejected: a promise that
  stays pending after a stop (an `await` that never returns).
- **`complete()` of an animation that never ends is a `RangeError`**: there is no end to jump to.
- **Checked up front.** A duration that is not a number of 0 or more, a delay or end delay that is not
  finite and iterations below 0 are a `RangeError`; no options at all is a `TypeError`. A sequence checks
  every segment before any starts.

```mermaid
flowchart TD
  opts["options"] --> chk{"checkAnimateOptions"}
  chk -->|bad| err["RangeError or TypeError"]
  chk -->|good| endt["getEndTime: delay + active + endDelay"]
  endt --> fin{"finite?"}
  fin -->|no| endless["complete() is a RangeError"]
  fin -->|yes| okay["complete() jumps there"]
  none["nothing to run on"] --> done["createFinishedControls: finished resolved, time 0"]
```
