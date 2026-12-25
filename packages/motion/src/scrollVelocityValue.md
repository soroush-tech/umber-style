# scrollVelocityValue.ts

## What it does

`scrollVelocityValue({ container?, axis? })` is a `styleValue` of how fast a scroller moves, in pixels
per second.

## The model

- **Sampling lives only while something moves.** A `scroll` event starts a kept-alive `read` function;
  while the position changes it measures `(position - last) / delta`, and once the position stops
  changing the velocity halves every 50 ms (`0.5 ** (delta / 50)`, so it does not depend on the refresh
  rate). Under 1 px/s it is set to 0 and the function is cancelled: a page at rest asks for no frame.
  Rejected: sampling every frame for good (a frame per page, forever) and setting 0 at the first quiet
  frame (a scroll event and a frame do not line up, so the value would flicker to 0 in mid-scroll).
- **The velocity is measured from the scroll position, not from events.** Events arrive when the browser
  chooses; positions are what moved. The baseline is read in the first sampled frame, which leaves the
  value at 0 and keeps sampling, and is kept after each sample, also across rests. Nothing is read when
  the driver is made: a position read right after elements and rules were inserted (a mount effect)
  makes the browser lay the page out inside that task. A jump by the very first scroll is therefore not
  a velocity.
- **The frame's delta is at least 1 ms** so two frames with one timestamp do not divide by 0.
- **Read, then write.** The position is read in the `read` step and the value is set in the `render` step
  of the same frame (`isImmediate`).
- **A server** has no window: the value stays at 0, nothing is listened to.

```mermaid
flowchart TD
  ev["scroll event"] --> on{"sampling already?"}
  on -->|yes| nothing["nothing"]
  on -->|no| ka["frame.read(sample, kept alive)"]
  ka --> s["sample: read the position"]
  s --> fi{"first frame ever?"}
  fi -->|yes| base["keep the position, keep sampling"]
  fi -->|no| ch{"position changed?"}
  ch -->|yes| v["velocity = distance / delta"]
  ch -->|no| h["velocity halves per 50 ms"]
  v --> rest{"under 1 px/s?"}
  h --> rest
  rest -->|yes| stop["velocity 0, cancel the sampling"]
  rest -->|no| keep["keep sampling"]
  stop --> wr["frame.render: value.set"]
  keep --> wr
```
