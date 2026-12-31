# springValue() and followValue()

A value that follows a target, with a spring or with a transition.

## API

| Name          | What it is                        |
| ------------- | --------------------------------- |
| `springValue` | Follows a target with a spring    |
| `followValue` | Follows a value with a transition |

```text
springValue(source, { stiffness, damping, mass, restDelta?, restSpeed?, unit?, cache? }): StyleValue
followValue(source, { duration, easing, unit?, cache? }): StyleValue
```

`springValue(source, options)` follows a target with a spring, frame by frame. The motion is the damped oscillator in closed form, so it is the same whatever the length of a frame. A target that changes in flight keeps the position and the speed the value has, so the motion bends and does not restart. It comes to rest exactly on the target when it is within `restDelta` of it and slower than `restSpeed`, and tells `animationStart` and `animationComplete`; `isAnimating()` and `jump()` work as for any value.

- `source`: a value (the spring follows it) or a number (the first target; `set(target)` on the result moves it).
- `stiffness`, `mass`: above 0. Required.
- `damping`: 0 or more (0 never comes to rest). Required.
- `restDelta`, `restSpeed`: both 0.01 by default.
- `unit`, `cache`: as for [`styleValue`](styleValue.docs.md).

It returns a value, and throws a `RangeError` for a stiffness or mass that is not above 0 and a damping below 0.

`followValue(source, options)` follows a value with a transition: each change of `source` makes it travel from where it is to the new number in `duration` milliseconds along `easing`. A change in flight starts a new transition from the number it shows.

- `source`: a value of a number or a percentage.
- `duration`: milliseconds, 0 or more. Required.
- `easing`: any easing of this package, as a description or CSS text (a spring overshoots). Required.
- `unit`, `cache`: as for [`styleValue`](styleValue.docs.md).

It returns a value, and throws a `RangeError` for a duration that is not 0 or more. Text that is not an easing throws a `TypeError` in the frame that reads it.

Types: `FollowValueOptions`, `SpringValueOptions`.

## Examples

A spring that follows a value, retargeted in flight, and one made from a number:

```ts
const target = styleValue(0, { cache })
const x = springValue(target, { stiffness: 170, damping: 26, mass: 1, cache })
target.set(100) // x moves towards 100 on the frames that follow
target.set(40) // a target that changes in flight keeps the position and the speed
const pointer = springValue(0, { stiffness: 300, damping: 30, mass: 1, cache })
pointer.set(80) // made from a number, set(target) retargets it
```

A value that takes 300 ms to reach each new target:

```ts
const target = styleValue(0, { cache })
const eased = followValue(target, { duration: 300, easing: 'ease-out', cache })
target.set(100) // eased travels to 100 in 300 ms
```
