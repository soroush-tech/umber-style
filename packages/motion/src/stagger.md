# stagger.ts

## What it does

`stagger` builds the function that gives each child of a list its delay, in milliseconds:
`(index, count) => ms`. It is pure and holds no state, so it fits a style function over a list; a
number in `animationDelay` is written as ms by the engine. The orders for a line are exactly the
design studio's `staggerSteps`, so a stagger drawn there has the same numbers here.

## The model

A child has an order: how many steps from the start of the wave. Its delay is the start delay plus
the order times the step.

- Line: `first` is `index`; `last` is `count - 1 - index`; `center` is
  `floor(abs(index - (count - 1) / 2))`, so both middles of an even count start together; a number is
  `abs(index - from)`.
- Grid (`[columns, rows]`, filled row by row; ours, the studio has none): the order is the
  Euclidean distance in cells from the start cell, not rounded, so a ripple is smooth. `first` is
  cell 0, `last` is cell `count - 1`, `center` is the middle of the grid (between cells when a
  dimension is even), a number is that cell.
- `ease`: with `maxOrder` the largest order for this count, the delay is
  `startDelay + ease(order / maxOrder) * maxOrder * step`. The ends keep their delay (0 and
  `maxOrder * step`); the easing moves the ones between. When `maxOrder` is 0 the delay is
  `startDelay`. Without `ease` the delay is the plain formula above (the same as `linear`).

Rejected: rounding grid distances (steps in the ripple, and it hides what `ease` can do); a
`maxOrder` kept between calls (the function stays pure, at the cost of a pass over `count`, only
when `ease` is set).

```mermaid
flowchart TD
  given["(index, count)"] --> check{"count >= 1, index in 0..count-1"}
  check -->|no| err["RangeError"]
  check -->|yes| grid{"grid?"}
  grid -->|no| line["line order"]
  grid -->|yes| dist["distance from the start cell"]
  line --> ease{"ease?"}
  dist --> ease
  ease -->|no| plain["startDelay + order * step"]
  ease -->|yes| max{"maxOrder = 0?"}
  max -->|yes| sd["startDelay"]
  max -->|no| spread["startDelay + ease(order / maxOrder) * maxOrder * step"]
```
