# easing.ts

## What it does

The types of an easing as a description. It is the shape the design studio stores and its Rust crate
reads: a `kind` tag, camelCase fields, jump positions in kebab case. Matching it exactly is what lets
a document authored in the studio go through `toCss` here and come out as the same CSS.

## The model

Eight kinds. Four have a CSS spelling of their own (`bezier`, `steps`, `linear`, `hold`) and four are
physics (`spring`, `bounce`, `wiggle`, `overshoot`) that `toCss` samples into a `linear()` ramp.
**There is no duration**: a segment's length on the timeline is the duration, and the physics fields
shape the curve inside it, which is what lets every kind compile to one CSS easing function.

The studio's `token` kind (an easing by name) is not here: a token is resolved before it reaches CSS,
and this package has no token map.

```mermaid
flowchart LR
  easing["Easing"] --> css["bezier, steps, linear, hold: CSS spelling of their own"]
  easing --> physics["spring, bounce, wiggle, overshoot"] --> ramp["sampled into linear()"]
```
