# springValue.ts

## What it does

`springValue(source, options)` makes a `styleValue` that follows a target with a spring, frame by
frame. The target is another value (the spring follows it whenever it changes) or a number (the
first target; `set(target)` on the result moves it). It is built on the animation hooks of
`styleValue`, so `isAnimating()`, `animationStart`, `animationComplete` and `jump` work.

## The model

- **The motion is the damped oscillator in closed form.** `stepSpring(state, stiffness, damping, mass,
  seconds)` takes the state (offset from the target and speed) and returns it `seconds` later. It is
  exact for any step, so a frame of 40 ms and four of 10 ms agree, which a stepwise integration would
  not. The three branches by damping ratio are the underdamped (oscillates), the critical (within 1e-6
  of 1) and the overdamped (two decays). `physics.ts` was not reused: its curves are the response to a
  step from rest, with no starting speed, and an interrupted spring starts with one.
- **A retarget keeps position and speed.** The position is the value's own number, read each frame; the
  speed is kept in the spring. A new target changes only what the offset is measured from, so the next
  step goes on from the same point with the same speed and the motion bends. No new animation starts for
  a retarget in flight (one `animationStart`, one `animationComplete`).
- **Rest is exact.** When the offset is within `restDelta` and the speed within `restSpeed` (both
  default 0.01) the value is written as the target itself, the speed is 0, the frame function leaves
  the loop and the animation completes. A target within `restDelta` of a value that is not moving is
  written at once, with no animation.
- **`jump` cuts it.** The stopper given to `styleValue` takes the frame function out of the loop and
  zeroes the speed: a spring that was cut starts the next motion from rest. The number it jumps to
  becomes its target, since it is at rest there.
- **`set` is the retarget when the spring was made from a number**, and the plain `set` of a value when
  it was made from another value (the target is that value then). The spring's own writes use the
  original `set`.
- **The options are checked**: stiffness and mass above 0, damping 0 or more (0 never rests; allowed),
  else a `RangeError`. Nothing has a default except `restDelta` and `restSpeed`.
- **On a server** there are no frames: the value stays where it is and a retarget leaves it
  `isAnimating()` until `jump`.

The value is numeric: its source is a number or a percentage, never a text value (a colour has nothing to
spring between), and it takes no text.

```mermaid
flowchart TD
  make["springValue(source, options)"] --> kind{"source is a value?"}
  kind -->|yes| listen["listen to its change"] --> retarget
  kind -->|no| setm["set(target) is retarget"] --> retarget
  retarget["retarget(next): target = next"] --> flying{"animating?"}
  flying -->|yes| keep["keep position and speed"]
  flying -->|no| near{"within restDelta?"}
  near -->|yes| snap["write the target"]
  near -->|no| start["control.start, frame.update(tick, kept alive)"]
  start --> tick["tick: stepSpring over the frame delta"]
  keep --> tick
  tick --> rest{"offset and speed at rest?"}
  rest -->|no| write["write target + offset, keep the speed"]
  rest -->|yes| done["write the target, speed 0, leave the loop, complete"]
```
