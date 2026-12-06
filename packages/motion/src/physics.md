# physics.ts

## What it does

Solves the four physics easings (`spring`, `bounce`, `wiggle`, `overshoot`) into a `PhysicsCurve`:
the progress at `t`, the inputs where the curve turns a corner (`breaks`) and how oscillatory it is
(`cycles`). `evaluate` reads `at`; `sampleLinear` needs all three. It is a port of the design studio's
Rust crate, and the values are pinned to its fixtures (`fixtures/README.md`).

## The model

All four are built from one thing: the step response of a mass on a spring released at -1 with no
velocity. `getStepError(zeta, u)` is how far it still is from rest at natural time `u = t * sqrt(k/m)`,
so nothing here needs a stiffness or a mass once the damping ratio `zeta` is known. Each kind folds the
error differently:

- **spring**: `1 + error`. `zeta` comes from the real constants (`damping / (2 sqrt(k m))`), floored at
  0.05 because an undamped spring never settles and would have no length.
- **bounce**: `1 - |error|`. Folding at 1 turns every crossing of rest into a landing. The segment ends
  on the last landing: a bounce has no settling time, its length is counted. The landings are the
  `breaks`.
- **wiggle**: the bare damped sine, cut at a whole number of half cycles so it ends on a zero
  crossing, divided by its first peak so the amplitude is reached exactly once. Its end value is the
  amplitude it swings to, not where it lands.
- **overshoot**: the step response up to its first peak, then a critically damped return onto 1.
  Splicing is what makes it cross 1 exactly once, which an underdamped spring on its own does not.

Bounce, wiggle and overshoot are authored by feel: stiffness is fixed at 1 and the damping is in
hundredths of critical (`damping / (100 sqrt(mass))`), capped at 0.95 so they always oscillate.

**The length of a settling curve** is found by `getSettleTime`: the natural time by which a decreasing
envelope of the error has fallen under 0.001. The error itself crosses zero every half cycle and cannot
be bisected; the envelope only falls. The search doubles until it brackets rather than guessing a
ceiling, because an almost undamped spring settles orders of magnitude later than a critical one.

Every curve is pinned at its end value at `t >= 1` (1, or 0 for a wiggle) instead of trusting its
formula, so a segment always arrives where the keyframe says.

```mermaid
flowchart TD
  easing["PhysicsEasing"] --> kind{"kind"}
  kind -->|spring| spring["zeta from k, c, m; span = settle time"]
  kind -->|"bounce, wiggle, overshoot"| count["zeta = damping / (100 sqrt m), at most 0.95"]
  count --> bounce["bounce: span = last landing"]
  count --> wiggle["wiggle: span = whole half cycles"]
  count --> overshoot["overshoot: span = peak + settle time"]
  spring --> curve["PhysicsCurve: at, breaks, cycles"]
  bounce --> curve
  wiggle --> curve
  overshoot --> curve
```
