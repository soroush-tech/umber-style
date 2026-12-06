# sampleLinear.ts

## What it does

Turns a physics curve into the points of a CSS `linear()` ramp. This is what lets a spring or a bounce
be handed to anything that only knows CSS easings (the browser's own animation engine, a lookup
table) without it knowing the physics. The ramp is the curve within 0.001 of progress, below what a
rendered pixel shows.

## The model

Two stages, both needed, each allowed 0.0005 of error:

1. **refine** finds points that follow the curve everywhere. It starts from a uniform grid scaled to
   how much the curve oscillates (32 per cycle, at least 8 cycles), unions it with the curve's own
   `breaks` (a corner the ramp must land on exactly), then bisects any interval whose chord strays
   from the curve at 25%, 50% or 75% (never narrower than 1e-6, so a corner cannot recurse forever).
2. **the greedy pass** throws away every point a straight line already covers. Each dense point joins
   the points `between` before the chord past it is tested, so the point that finally breaks the chord
   is never the one kept: the one before it is, and becomes the next anchor. This keeps the ramp of a
   long settling spring from running to thousands of stops.

The order of the arithmetic and the tolerances are the reference's exactly: the output is compared to
it as text (`fixtures/linear-css.json`), so "close" is not enough.

```mermaid
flowchart TD
  curve["PhysicsCurve"] --> grid["grid: 32 x max(cycles, 8) points"]
  curve --> breaks["breaks"]
  grid --> union["sorted, deduplicated"]
  breaks --> union
  union --> split["split each interval until chords at 25, 50, 75% follow the curve"]
  split --> greedy["greedy: extend the chord while every point between is within tolerance"]
  greedy --> ramp["kept points: first, last and every anchor"]
```
