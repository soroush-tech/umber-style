# snap.ts

## What it does

`snap(step)` makes a function that rounds a number to a multiple of `step`; `snap(points)` makes one that
rounds to the nearest of a list of numbers.

## The model

- A step uses `Math.round(value / step) * step`: a result is a float of that product, so `snap(0.1)(0.3)`
  can be `0.30000000000000004`. No rounding of the digits is added; write the format you want with `pipe`.
- Points are compared by distance; of two as near, the lower one wins, so the result does not depend on
  the order of the list.
- A step that is not a finite number above 0, and an empty list, are a `RangeError` when `snap` is called,
  not when the function runs.

```mermaid
flowchart TD
  s["snap(target)"] --> k{"a number?"}
  k -->|yes| ok{"finite and above 0?"}
  ok -->|no| e["RangeError"]
  ok -->|yes| st["round to a multiple"]
  k -->|no| em{"empty?"}
  em -->|yes| e
  em -->|no| pt["the nearest point, the lower in a tie"]
```
