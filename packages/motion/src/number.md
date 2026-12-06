# number.ts

## What it does

Writes the numbers that end up in a CSS easing function. Chrome parses the output, and the fixtures
compare it as text, so the spelling is part of the contract and not a formatting choice.

## The three spellings

- `formatNumber`: JavaScript's `String(number)`. The reference spells negative zero `0` and switches
  to an exponent below 1e-6 and from 1e21 on by hand; `String` already does all three.
- `formatExact`: 12 significant digits first (`toPrecision(12)`), then `formatNumber`. It is for
  numbers a person authored (a bezier control point, a `linear()` stop): scaling by 100 leaves float
  noise, and rounding to 12 digits drops it while keeping every digit anyone typed.
- `formatSampled`: 5 decimals, for numbers the sampler produced. The sampler's budget is 0.001 of
  progress, so five decimals throws nothing away. **A tie rounds towards positive infinity**
  (`floor(x * 1e5 + 0.5) / 1e5`), as `toFixed` does and as the reference does: a sampled ramp lands
  on exact ties constantly (every stop of a 256-point grid is a dyadic fraction), so rounding the
  other way changes about one stop in two.

```mermaid
flowchart LR
  authored["authored number"] --> exact["formatExact: 12 significant digits"] --> text
  sampled["sampler output"] --> fixed["formatSampled: 5 decimals, ties up"] --> text
  text["formatNumber: String, -0 as 0"]
```
