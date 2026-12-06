# easingHelpers.ts

## What it does

Three ways to make one easing out of another, all returning CSS strings: `reverseEasing` (played
backwards), `mirrorEasing` (an in-easing made in-out) and `anticipate` (a constant: the curve that
pulls back first, then overshoots in on an exponential).

## The model

An easing is a function of progress `e(t)`. `reverseEasing` is `1 - e(1 - t)`, `mirrorEasing` is
`e(2t) / 2` for the first half and `1 - e(2 - 2t) / 2` for the second, `anticipate` is
`0.5 * backIn(2t)` then `0.5 * (2 - 2^(-10(2t - 1)))` with `backIn` the `easeInBack` curve.

- A cubic bezier reversed stays a bezier, with its control points turned about the centre,
  `(1-x2, 1-y2, 1-x1, 1-y1)`: exact, and short.
- Everything else is **sampled** by `sampleLinear` (the sampler of the physics kinds, within 0.001 of
  progress) and written like a physics ramp (5 decimals), so the output is stable. The joint of
  `mirrorEasing` and `anticipate` at 0.5 is given as a break, a corner the ramp lands on exactly.
- The formula of `anticipate` stops 0.001 short of 1 at the end, so the curve is pinned at 1 at
  `t = 1` (as the physics curves are).
- Sampling a discontinuity (`steps`, `hold`) gives a ramp that climbs in a very narrow span instead of a
  jump: a CSS `linear()` cannot jump. Reverse a step easing with `steps(n, jump-start)` instead.
- Results are memoised by helper and input; text that is not an easing throws a `RangeError`.
  `anticipate` is sampled once, when the module loads.

```mermaid
flowchart TD
  css["CSS easing"] --> parse["fromCss"] -->|"not an easing"| err["RangeError"]
  parse --> kind{"reverse of a bezier?"}
  kind -->|yes| bez["cubicBezier with turned points"]
  kind -->|no| fn["e(t): evaluate"] --> samp["sampleLinear"] --> write["linear(...) text"]
```
