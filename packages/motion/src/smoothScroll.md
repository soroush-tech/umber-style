# smoothScroll.ts

## What it does

`smoothScroll({ container?, axis?, smoothing? })` is an optional runtime that glides wheel scrolling of
the page or of one container. It is off until called, and returns what stops it.

## The model

- **A target and a glide.** A wheel does not scroll; it moves a target position (clamped to the scroll's
  ends) and the scroll closes the distance on the frame loop, each frame by `1 - exp(-delta / smoothing)`
  of what is left: a time constant, so the glide is the same at 60 Hz and 144 Hz. Wheels in one glide
  add to one target. It stops when the distance is under 0.5 px, landing exactly on the target. Rejected:
  a fixed lerp factor per frame (rate-dependent) and a spring (overshoot at a boundary, more state).
- **It owns the wheel only.** The listener is non-passive, because it calls `preventDefault`. Touch, keys,
  the scrollbar and anchors are left to the browser; so are `ctrl` + wheel (zoom), an event someone already
  handled, a wheel over a nested element that scrolls on the axis (found by walking up to the scroller
  and reading `overflow` and the room to scroll), and a wheel that cannot move the scroll (at an end),
  where `preventDefault` would break scroll chaining.
- **It notices when it is not alone.** Each frame it reads the scroll first and compares it with what it
  wrote last; more than 1 px apart means something else moved the scroller (a key, a drag, an anchor), so
  the glide ends. The next wheel starts from the real position. One read, then one write, in the
  `render` step.
- **Reduced motion and servers do nothing**: the cleanup is a no-op. The query is read once.
- **No inline styles and no CSS change**: it writes with `scrollTo({ behavior: 'instant' })`.

```mermaid
flowchart TD
  wh["wheel"] --> skip{"handled, ctrl, nested scroller?"}
  skip -->|yes| nat["native"]
  skip -->|no| nx["next = clamp(base + delta)"]
  nx --> same{"next equals base?"}
  same -->|yes| nat
  same -->|no| pd["preventDefault, set the target"]
  pd --> run{"gliding?"}
  run -->|no| st["start frame.render(tick, kept alive)"]
  run -->|yes| keep["target moved only"]
  st --> tk["tick: read the scroll"]
  keep --> tk
  tk --> mv{"moved by something else?"}
  mv -->|yes| stp["stop"]
  mv -->|no| wr["write base + part of the distance"]
  wr --> arr{"under 0.5 px?"}
  arr -->|yes| land["land on the target, stop"]
```
