# easingCss.ts

## What it does

Both directions between an `Easing` description and CSS text: `toCss` writes the
`<easing-function>`, `fromCss` reads one back, and `fillLinearStops` is the one place that decides the
inputs a `linear()` list leaves out (the `linear()` constructor of `easingValues.ts` uses it too).

## The model

**`toCss`** is compared as text against the studio's output (`fixtures/linear-css.json`, 126 cases,
and `easing.json`), so the spelling is the contract:

- `hold` is `steps(1, end)`: the spelling it is read back from.
- a bezier writes its x values clamped to 0..1 and every number with `formatExact`;
- `steps` is always in the `jump-*` form, never `start` or `end`;
- `linear` writes `value at%` with `formatExact` (so `0.07 * 100` is `7%`);
- the four physics kinds are sampled by `sampleLinear` and written with `formatSampled`.

**`fromCss`** accepts the keywords (each a bezier or a step by definition), `cubic-bezier()` (x in
0..1, four finite numbers), `steps()` (a whole count, `start` and `end` as well as `jump-*`; `jump-none`
needs two, the others one) and `linear()`. Everything else is `undefined`: a refusal is a value, not an
exception. `steps(1, jump-end)` comes back as `hold`, because that is the spelling the studio writes
and the two are the same curve.

**`linear()` stops** follow CSS: a stop is a number with zero, one or two percentages, and two
percentages emit two points with the same value (a flat run). The missing inputs are filled in three
passes, in this order and no other: the ends default to 0% and 100%, every input is raised to at least
the highest before it, then each run of gaps is spread evenly between the inputs that bracket it.

**Numbers** are read the way the reference reads them: empty text is 0 (so `cubic-bezier(0, 0, 1, )`
reads with a 0), a decimal with an optional sign and exponent is itself, anything else is `NaN` and
refuses the whole value.

```mermaid
flowchart TD
  text["CSS text"] --> keyword{"keyword?"}
  keyword -->|yes| easing
  keyword -->|no| fn{"name(args)?"}
  fn -->|"cubic-bezier"| bezier["four finite numbers, x in 0..1"] --> easing
  fn -->|steps| steps["whole count, known position; steps(1, jump-end) is hold"] --> easing
  fn -->|linear| stops["stops, then fillLinearStops"] --> easing
  fn -->|"other"| none["undefined"]
  easing["Easing"] --> toCss["toCss"] --> out["text: exact numbers, jump-* steps, physics sampled"]
```
