# interpolate.ts

## What it does

Mixing values and mapping a value in one range onto another: `mix`, `interpolate`, and the three
helpers they are made of (`clamp`, `progress`, `wrap`). There is no reference fixture for this file;
its tests state the values they expect.

## The model

`mix(from, to, amount)` is linear in `amount` and extrapolates outside 0..1. What it can mix:

- **numbers**;
- **strings with the same text around their numbers**, mixed number by number: a length with one unit,
  percentages, lists (`'0px 10px'` to `'4px 20px'`). The test is that replacing every number by `#`
  gives the same text for both; if not, a `TypeError` (the result would have no meaning, and there is
  no fallback rule invented for it). Results go through `formatExact`, so `0.1 + 0.2` writes `0.3`.
- **two colours** (hex of 3, 4, 6 or 8 digits, `rgb()`/`rgba()` with numbers or percentages, comma or
  space syntax, `hsl()`/`hsla()` with a hue in degrees), mixed in **Oklab**.

**The colour maths.** Both colours go from sRGB to linear light (the sRGB transfer function), then to
Oklab by Bjorn Ottosson's two matrices and a cube root. `L`, `a` and `b` are mixed **premultiplied by
alpha**, as CSS mixes, so a transparent end contributes no colour of its own; the result is divided by
the mixed alpha (transparent black when that is 0), converted back, and each channel is rounded and
clamped to 0..255, which also keeps an extrapolated mix in range. The alpha is clamped to 0..1. It is
written `rgb(r, g, b)`, or `rgba(r, g, b, a)` with the alpha at three decimals when it is not 1. The
mid point of black and white is `rgb(99, 99, 99)`, the lightness 0.5 of Oklab, not 128.

`interpolate(inRange, outRange, { clamp, ease })` maps piecewise between the stops (ascending, paired
one to one). `clamp` (default true) holds the progress of the first and last segment in 0..1, so a
value outside the range stays at the nearest end; with `clamp: false` it extrapolates. `ease` (a
function, an `Easing` or CSS text) shapes the progress inside each segment, and only inside it:
extrapolation stays linear. A segment with equal ends is a step (`progress` is 0 below, 1 from there).

```mermaid
flowchart TD
  value["value"] --> segment["find the segment of inRange"] --> along["progress in the segment"]
  along --> clamp{"clamp?"} --> ease["ease, inside 0..1"] --> mixValue["mix(out[i], out[i+1], p)"]
  mixValue --> kind{"what"}
  kind -->|numbers| linear["linear"]
  kind -->|two colours| oklab["Oklab, premultiplied, rgb() or rgba()"]
  kind -->|other strings| list["number by number, same text around them"]
```
