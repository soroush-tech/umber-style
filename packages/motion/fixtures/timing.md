# `fixtures/timing.json`

What Chrome's own `getComputedTiming()` reported, for twenty timings at twenty local times each.

## Why Chrome and not the spec

The timing model is short enough to read off the Web Animations spec and get subtly wrong - and
two of its rules are only visible at a single instant, so a mistake in either survives ordinary
use and shows up as an animation that flickers at the end of a loop. Reading the specification is
how those bugs get written; measuring the engine is how they get found. Chrome is this project's
fidelity reference everywhere else, and it is the engine the captures come from.

Recording it also caught a real divergence: the spec's rule handing a phase boundary to the side a
backwards clock is leaving is **not what Chrome does** (`../src/timing.md`).

## How it was read

Each case animates `opacity` with `easing: 'linear'`, so `getComputedTiming().progress` is the
directed progress with no easing folded in - the same thing `Timing::progress_at` returns. The
animation is paused and `currentTime` set to each time, which sets the effect's local time
directly.

`null` progress means the effect does not apply there, which is what a fill that does not reach is
meant to produce.

## What the twenty cases cover

Delay both ways, end delay, all four fills, whole/fractional/zero/infinite iterations, an iteration
start both inside and past the first iteration, all four directions, a zero duration, and playback
rates of 1, 0.5 and -1. The spec test asserts the fixture still contains the named cases, so
trimming it is a failing test rather than a quiet loss of coverage.

## Regenerating

Unlike `easing.md`'s fixture, this one **can** be regenerated - the oracle is Chrome, not code
being deleted. Expect the exact-boundary readings to move by an ulp between Chrome versions; the
spec test forgives exactly that and nothing more.
