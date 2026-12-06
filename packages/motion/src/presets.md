# presets.ts

## What it does

The easings the design studio offers by name, as values: each is the CSS string of its model (the
constructors of `easingValues.ts`), so one picked in the studio and one used here are the same text.
The numbers are those of the studio's `presets.rs`, and `fixtures/linear-css.json` holds the CSS the
studio writes for every one: the test compares each preset with it byte for byte.

## The model

- **Curves** are plain constants: `easeIn`, `easeOut`, `easeInOut`, the three `back` ones, and the seven
  families (sine, quad, cubic, quart, quint, expo, circ) with `In`, `Out`, `InOut` and `OutIn`. A
  family's out-in is its in-out with the axes swapped, `(y1, x1, y2, x2)`: reflecting a bezier in the
  diagonal inverts the curve. There is no constant for `linear` (it is the CSS keyword) and `hold`
  lives in `easingValues.ts`.
- **Physics presets** are frozen groups by kind (`springs`, `bounces`, `wiggles`, `overshoots`) whose
  members are **getters**. A ramp is sampled the first time it is read (and the constructors memoise it),
  so importing the package costs nothing for the ones an app never uses; the groups still read as
  objects of strings. The studio's four named springs are one "bounce" number `b` with stiffness 100,
  mass 1 and damping `20(1 - b)` rounded to 2 decimals; the rest give their own numbers.

```mermaid
flowchart LR
  family["family points: in, out, in-out"] --> bezier["cubicBezier"]
  family -->|"axes swapped"| outIn["out-in"] --> bezier
  physics["springs, bounces, wiggles, overshoots"] -->|"getter, on first read"| ctor["spring / bounce / wiggle / overshoot"]
  ctor --> memo["memo of easingValues"] --> css["CSS string"]
  bezier --> css
```
