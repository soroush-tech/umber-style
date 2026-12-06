# evaluate.ts

## What it does

The progress of an easing at a time: `evaluate(easing, t)`, with the easing as a description or as CSS
text. It is for what CSS cannot give you (a value computed in script, a test, a non-CSS platform); the
browser runs the CSS the other way.

## The model

`t` is clamped to 0..1 (a segment has no meaning outside itself) but **the answer is not**: a spring, an
overshoot or a wiggle leaving 0..1 is what makes it that easing. Per kind:

- **bezier**: the input `x(s)` is found by 60 halvings, not Newton's method. `x` is monotonic once its
  controls are clamped, so halving always brackets, and there is no derivative to go flat near the
  ends. Sixty halvings leave nothing but the curve's own value. y is not clamped.
- **steps**: the number of jumps is not the number of steps (`jump-none` has one fewer, `jump-both` one
  more). The `isBefore` flag is CSS Easing's before flag: `t` is approached from below, so landing
  exactly on a jump takes the value before it. `progressAt` of `timing.ts` reports it.
- **linear**: the chord of the segment `t` falls in, extrapolated past the ends; of two points sharing
  an input the later one wins (a discontinuity). One point reads as itself, none as 0.
- **hold**: 0 until `t` reaches 1.
- **physics**: `PhysicsCurve.at`. The curve is solved on each call, which is fine for the occasional
  evaluation; a hot loop should build CSS with `toCss` and let the browser run it.

Text that `fromCss` refuses throws a `TypeError` (an easing that cannot be read has no answer to give).

```mermaid
flowchart LR
  input["Easing or CSS text"] --> read["fromCss, when text"] --> kind{"kind"}
  t["t, clamped to 0..1"] --> kind
  kind --> bezier["bisection"]
  kind --> steps["jumps, before flag"]
  kind --> linear["chord, extrapolated"]
  kind --> hold
  kind --> physics["PhysicsCurve.at"]
```
