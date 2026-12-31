# stats.ts

## What it does

Turns the times between frames of one recording into numbers, and compares the two arms of a scenario over
the rounds. Pure functions: the app gives them what it recorded.

## The model

- A frame is **late** when it took more than 1.5 budgets (`1000 / refresh rate`). Times between frames move
  around the budget, so "more than the budget" would count about half of the frames that were on time.
  `missed` adds the refreshes that each late frame skipped.
- The refresh rate is the median of a calm recording, taken as 60, 90, 120 or 144 when within 8%.
- `p95` is by the nearest rank.
- The difference is **paired**: engine minus alone of the same round, because the two were recorded one right
  after the other. The spread is half of the 95% confidence interval of the mean difference (Student's t).
  A difference inside the spread is noise (`=`). One round has no spread, so it is always `=`.
- A steady difference can still be nothing: the edge of the window moves the count of frames by one, and
  the frame clock moves times by less than a millisecond. `FLOORS` holds those sizes (1 frame, 1 ms).

```mermaid
flowchart TD
  rec["a recording: intervals, mounts"] --> sum["summarize: frames, late, missed, longest, p95, mounts"]
  sum --> pair["compare: engine minus alone of each round"]
  pair --> ci{"mean difference larger than the spread and the floor?"}
  ci -->|"no, or one round"| noise["="]
  ci -->|"yes"| side["+ engine higher, - engine lower"]
```

Six scenarios of six numbers are 36 comparisons, so about two of a run with no real difference can read as
one. A difference counts when a second run shows it too.
