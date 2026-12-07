# frame.ts

## What it does

The one loop that everything JavaScript drives in motion shares: values, springs and `animate` (later
tasks) ask it for a frame instead of each calling `requestAnimationFrame`. It runs three steps in a
fixed order, once per animation frame: `read`, `update`, `render`. Reads before writes means a process
that measures never sees the layout a process that writes has just dirtied, so the frame has no layout
thrash however many parties take part.

It also holds the time (`frameData`, `time.now()`) and the manual clock that tests use to drive
frames by hand.

## The model

- **Three steps, each with three sets.** `current` (runs in the frame that is running), `next` (runs in
  the following frame) and `keepAlive` (runs every frame). At the start of a frame each step's `next`
  becomes its `current`, and its `next` starts again as a copy of `keepAlive`. Keep-alive functions are
  therefore queued at the start of a frame, not when they run, so one that throws does not drop out of
  the loop and one that is cancelled is gone from the next frame.
- **Scheduled in a frame means the next frame.** A function that a running function schedules goes to
  `next`. This is what makes a loop that schedules itself (an animation) run once per frame and not
  forever inside one. `isImmediate` is the exception, and the only one: while a frame runs and the
  step has not finished, the function joins `current` (a `Set` iterated live visits it), so a read that
  decides a write can have it run in the same frame. For a step that is done it falls back to `next`.
  Asking for itself with `isImmediate` does nothing the second time: it has run, and a set holds it once.
- **It starts on first use and stops when idle.** `requestAnimationFrame` is asked for when something is
  scheduled and no frame is asked for yet; after a frame it is asked again only if some step has
  something in `next`. An idle loop holds no timer. The first frame after idle has no frame before it,
  so its `delta` is one frame at 60 Hz, not the time since the last run.
- **`delta` is capped** at `MAX_FRAME_DELTA` (40 ms), and never negative: a tab that was in the
  background resumes with one normal-looking step, not a jump of seconds.
- **`time.now()`** is the timestamp of the frame while a frame runs, so everything in a frame sees one
  time. Outside a frame it is one reading of the clock, held until the microtask queue clears
  (`queueMicrotask`): code that runs in one go sees one time, and the next task reads again.
- **A server has no frames.** Without `requestAnimationFrame` (checked at each use, never at load, so no
  global is touched when the module loads) scheduling does nothing and returns the function. It does
  not queue, so nothing waits for a frame that never comes.
- **`hasFrames()`** says whether anything would run a scheduled function (the page's
  `requestAnimationFrame` or a manual clock). It is internal: `animate` asks it to give a value on a server
  controls that are done, instead of a promise that never resolves.
- **A throwing function** ends the run of that frame (the error reaches the page's handler as any error
  in a frame callback does), but the loop stays sound: `finally` resets the running flag and asks for the
  next frame.

## The manual clock

`startManualClock()` is the one switch tests need. It replaces the source of frames and of the time
with a clock that starts at 0 and moves only with `advance(ms)`; it also clears everything the loop
held, so each test starts from nothing. `advance(ms)` moves the clock, forgets the held `time.now()` and
runs the frame that was asked for, if any, at the new time: one frame per call, so a test chooses the
size of every step and a frame that nobody asked for does not happen. `stop()` gives the page back.

Decided: one function with two members, not a `frame.step()` on the loop (the loop would carry a test
member in production) and not a global switch (state that a test can forget to undo). Rejected: fake
timers. They fake `requestAnimationFrame` and `performance.now` separately and the loop would then
depend on which of them a test chose to fake.

A frame asked for from the page before the clock took over (or after it let go) carries a token and is
ignored when it arrives: it is not the loop's frame any more.

```mermaid
flowchart TD
  sched["frame.read / update / render (fn, isKeptAlive, isImmediate)"] --> src{"requestAnimationFrame\nor a manual clock?"}
  src -->|neither: a server| none["return fn, queue nothing"]
  src -->|yes| imm{"isImmediate, a frame runs,\nstep not done?"}
  imm -->|yes| cur["step.current"]
  imm -->|no| nxt["step.next (and keepAlive if asked)"]
  nxt --> reqf["ask for one frame, if none is asked for"]
  reqf --> runf["runFrame(timestamp)"]
  runf --> rot["frameData; per step: current = next, next = copy of keepAlive"]
  rot --> order["read, then update, then render"]
  cur --> order
  order --> more{"anything in a next?"}
  more -->|yes| reqf
  more -->|no| idle["idle: the next frame starts from the first-frame delta"]
```
