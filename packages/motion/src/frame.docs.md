# The frame loop

Everything JavaScript drives shares one loop, so reads happen before writes.

## API

| Name                   | What it is                                                                      |
| ---------------------- | ------------------------------------------------------------------------------- |
| `frame`, `cancelFrame` | Schedule a function in the read, update or render step, and take it out         |
| `frameData`, `time`    | The timestamp and delta of the frame, and one time for code that runs in one go |
| `startManualClock`     | A clock that a test moves                                                       |

```text
frame.read(fn, keepAlive?, immediate?): fn
frame.update(fn, keepAlive?, immediate?): fn
frame.render(fn, keepAlive?, immediate?): fn
cancelFrame(fn): void
frameData: { timestamp: number; delta: number }
time.now(): number
startManualClock(): { advance(milliseconds): void; stop(): void }
```

Everything JavaScript drives shares one loop, so reads happen before writes and one `requestAnimationFrame` serves them all. `frame.read`, `frame.update` and `frame.render` each take a function, run it in that order in the next frame, and return it. The loop starts when something is scheduled and stops when nothing is kept alive. `frameData` is the `timestamp` and `delta` of the frame (the delta is never more than 40 ms), and `time.now()` is one time for code that runs in one go.

- `fn`: called with `frameData`.
- `keepAlive` (the second argument): `true` keeps it running every frame, and `cancelFrame(fn)` takes it out. Default `false`.
- `immediate` (the third argument): a function scheduled while a frame runs waits for the next frame, unless `true` asks for this one and its step has not finished. Default `false`.
- `milliseconds`: how far `advance` moves the clock; it runs the frame that was asked for. `stop()` gives the page back.

None of these throws. Where there is no `requestAnimationFrame` nothing runs.

Types: `FrameData`, `FrameFunction`, `ManualClock`.

## Examples

A measure, a function that runs every frame and a write after every read, then the cancel:

```ts
let width = 0
frame.read(() => {
  width = 200 // measure here, before anything is written
})
const tick = frame.update(({ delta }) => {
  seen.push(delta)
}, true) // true: every frame, until it is cancelled
frame.render(() => {
  seen.push(width) // write here, after every read
})
cancelFrame(tick)
```

## Limits

- The frame loop drives nothing by itself: `styleValue`, the derived values, `springValue` and `followValue` are what use it.
