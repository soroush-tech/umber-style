# scrollInfo.ts

## What it does

`scrollInfo(fn, { container? })` calls `fn` with where the page or a container is on both axes, once per
frame while it scrolls.

## The model

- **It is `scrollVelocityValue` for both axes, with a callback.** A `scroll` event starts sampling: a
  `read`-step function kept alive that measures `readScroll` and `readMaxScroll` (`scroller.ts`) on each
  axis and calls `fn`. Sampling stops in the frame where no axis moved since the one before, after that
  frame's call, so `fn` is told about rest once (velocity 0) and a page at rest costs no frame.
- **The numbers.** `velocity` is the change since the last frame over the frame's delta (at least 1 ms),
  in pixels per second, not smoothed. `progress` is `current / scrollLength` held to 0..1, 0 with nothing
  to scroll. `time` is the frame's timestamp.
- **Set-up reads nothing.** A position or a size read right after elements and rules were inserted (a
  mount effect) makes the browser lay the page out inside that task. The first reading is in the frame
  of the first scroll. It has no position before it, so its velocity is 0 and it counts as moving:
  sampling goes on, and the next frame measures or reports rest. Rejected: a position taken at set-up,
  or in a frame after it, only for the velocity of one first frame.
- `fn` runs in the `read` step. A value it sets is written in the same frame's `render` step.
- No window: nothing is listened to. Cleanup removes the listener and cancels the sampling.

```mermaid
flowchart TD
  sc["scroll event"] --> s{"sampling?"}
  s -->|yes| i["nothing"]
  s -->|no| k["frame.read(sample), kept alive"]
  k --> m["measure x and y: current, length, progress, velocity (0 in the first frame ever)"]
  m --> mv{"any axis moved?"}
  mv -->|no| st["stop sampling"] --> f["fn(info)"]
  mv -->|yes| f
```
