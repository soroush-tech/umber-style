# animateSequence.ts

## What it does

Runs `animate([...segments and labels], options)`: places each segment on one clock, starts each as a
plain animation, and returns one set of controls over all of them.

## The model

- **A segment becomes a delay.** Its start is worked out first, and the animation it starts has
  `delay = start + its own delay`. No scheduler sits between the declaration and what runs: a value
  and an element both just have a delay, so every segment is the same animation it would be alone, and
  `time` is one clock for all (each child's local time includes its delay).
- **`at` places a segment.** A number is milliseconds from the start of the sequence. `'+200'` and
  `'-100'` are from the end of the segment before; `'<'` is its start; any other string is a label.
  With no `at` a segment starts when the one before ends. A string item of the array defines a label at
  the end of the segment before (0 for the first). "The segment before" is the one before in the array,
  not the one that ends last, so a sequence reads in the order it was written.
- **The end of a segment** is `start + delay + duration * iterations + endDelay` (`getEndTime`), so the
  next one starts after the whole of it. A segment that never ends makes a following default start
  infinite, which is a `RangeError`.
- **Refused before anything starts:** an unknown label (`TypeError`), a label that is empty, looks like a
  position (`'<'`, `'+5'`) or is defined twice (`TypeError`), a segment that is not `[target, to, options]`
  (`TypeError`), a start that is negative or not finite (`RangeError`), bad options (`RangeError`). A
  segment that fails later, on its keyframes, stops the ones that already started and rethrows.
- **The sequence's `delay`** is added to every start; it is the only option of the whole.
- **The controls act on every child.** `time` reads the largest, since a child that ended holds its end;
  setting it sets all. `speed` is stored and set on all. `finished` is all of the children's. `complete()`
  of a sequence that has a segment that never ends is a `RangeError` before any child moves.

```mermaid
flowchart TD
  items["items: segments and labels"] --> place["place: resolveStart for each, labels on the way"]
  place --> bad{"refused?"}
  bad -->|yes| err["TypeError or RangeError, nothing started"]
  bad -->|no| start["animateTarget(target, to, delay = start + delay) for each"]
  start --> fail{"one throws?"}
  fail -->|yes| undo["stop the ones started, rethrow"]
  fail -->|no| ctl["one set of controls over the children"]
```
