# delay.ts

## What it does

`delay(fn, milliseconds)` runs `fn` once after a time, on the frame loop, and returns its cancel.

## The model

- **The frame loop's time, not a timer.** It notes `time.now()` at the call and keeps a function alive in
  the `update` step; the first frame whose timestamp is `milliseconds` or more after the start cancels it
  and runs `fn`. A manual clock drives it in tests, a background tab (whose frames stop) does not run it
  early, and `press`'s `hold` is built on it.
- **Where there are no frames** (a server) the function is never scheduled, so `fn` never runs and the
  cancel is harmless.
- **Registered with the scope** that is running, if any, so a `scope` cancels its delays.
- A `milliseconds` of 0 runs in the first frame, not at once.

```mermaid
flowchart TD
  c["delay(fn, ms)"] --> t["note the start time"] --> k["frame.update, kept alive"]
  k --> f{"timestamp - start >= ms?"}
  f -->|no| k
  f -->|yes| x["cancel the frame function, run fn"]
  c --> r["return the cancel, registered with the scope"]
```
