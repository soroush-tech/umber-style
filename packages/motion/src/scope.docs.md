# scope(), delay(), pipe() and snap()

One stop for everything made in a function, a delay on the frame loop, and two small helpers.

## API

| Name    | What it is                          |
| ------- | ----------------------------------- |
| `scope` | Collects cleanups and ends them all |
| `delay` | Runs a function after some frames   |
| `pipe`  | Composes functions                  |
| `snap`  | Rounds to a step or to points       |

```text
scope(setup: () => void): () => void
delay(fn: () => void, milliseconds: number): () => void
pipe(...fns): (value) => value
snap(step: number): (value: number) => number
snap(points: number[]): (value: number) => number
```

**`scope(setup)`** runs `setup` and collects every cleanup of the effects, listeners and delays created while it runs, and the `destroy` of every value made in it (`styleValue`, the derived values, `pointerValue`...). The function it returns ends them all, the last made first. A scope inside a scope is one of the cleanups of the outer one. Only what is created while `setup` runs is collected, not what a callback makes later. When `setup` throws, what it made is ended and the error is thrown on.

**`delay(fn, milliseconds)`** runs `fn` once, in the `update` step of the first frame at least that long after the call, and returns its cancel; a manual clock drives it. It throws nothing.

**`pipe(...fns)`** composes functions from left to right, and returns the composed function. It throws nothing.

**`snap(step)`** rounds to a multiple of the step, and **`snap(points)`** to the nearest of the points (the lower one in a tie). It returns the function that rounds, and throws a `RangeError` for a step that is not a finite number above 0 and for an empty list of points. No parameter of these has a default.

## Examples

Everything made in a scope, ended together:

```ts
const stop = scope(() => {
  const open = styleValue(0, { cache }) // destroyed with the scope
  attrEffect(box, { ariaExpanded: open })
  hover(box, () => {
    open.set(1)
    return () => open.set(0)
  })
  delay(() => open.set(1), 1000) // cancelled with the scope
})
// ...later: stop() ends the value, the effect, the listener and the delay
```

Steps and points snapped, a composed function and a delay:

```ts
const toStep = pipe(snap(10), (value: number) => `${value}px`)
toStep(47) // '50px'
snap([0, 25, 100])(60) // 25
delay(() => (timer += 1), 100) // after 100 ms of frames; returns its cancel
```

## Limits

- `scope` collects only what is created while its setup runs, and `delay` counts frames, so it never runs where there are none.
