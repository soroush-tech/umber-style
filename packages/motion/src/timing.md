# timing.ts

## What it does

A clock reading into a progress: the Web Animations timing model, less what needs a document.
`progressAt(timing, localTime)` answers "it is `progress` of the way through iteration `n`" or "it does
not apply here" (`undefined`), which is what an effect whose fill does not reach there means. It is
the only part of the package that knows what a millisecond is.

`localTime` is the effect's own clock: the timeline's time less the start time, scaled by the playback
rate. **The caller owns that conversion.** Only the playback rate's sign is read here, for the phase
boundaries.

## The pipeline

`progressAt` only chains small helpers, one per step: `resolveTiming`, `getPhase`, `isFilled`, `getActiveTime`, `getOverallProgress`, `getSimpleProgress`, `getIteration`, `isForwardsIteration` and `snapEnd`.

`local time -> phase -> active time -> overall progress -> simple progress -> directed progress`. Each
step can erase the answer or change its meaning, in the spec's order. It is Blink's calculation,
checked against Chrome: `fixtures/timing.json` is what `getComputedTiming()` reported for twenty
timings at twenty local times each.

Rules that are easy to get backwards:

- **Reaching the end on a boundary is the end, not a new beginning.** `iterations: 3` at exactly
  3 x duration has a fractional part of 0; reporting 0 would snap a finished animation back to its
  start, so it is 1 and the iteration is the last one. Only where the active time is the whole active
  duration: an end delay that cuts the interval short on a boundary leaves the effect at the start of
  the iteration it cut into.
- **An iteration's parity decides its direction.** `alternate` reverses the odd ones,
  `alternate-reverse` the even ones; an endless count is even.
- **A boundary belongs to the phase the clock is leaving.** Forwards the end is already after;
  backwards (negative rate) the start is already before.
- **A microsecond is the same instant.** A time within 0.001 ms of a boundary is snapped onto it, and a
  progress within two ulps of 0 or 1 at the end counts as it, so a `steps()` easing reaches its last
  step.
- **`isBefore`** is the before flag: the effect is before its interval running forwards, or after it
  running backwards. Only a `steps()` easing reads it.

Not ported: timelines driven by progress (scroll and view) and their ranges. They need the geometry of
a scroller, which this package does not have.

```mermaid
flowchart LR
  time["localTime"] --> phase{"phase: before, active, after (snapped to 1 microsecond)"}
  phase --> fill{"fill reaches here?"}
  fill -->|no| none["undefined"]
  fill -->|yes| active["active time"] --> overall["overall progress, in iterations"]
  overall --> simple["simple progress: fraction, 1 at the end of the interval"]
  simple --> direction["direction by iteration parity"] --> result["iteration, progress, isBefore"]
```
