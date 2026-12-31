# Turning an easing round

Three ways to make a new easing from one you have.

## API

| Name            | What it is                      |
| --------------- | ------------------------------- |
| `reverseEasing` | An easing played backwards      |
| `mirrorEasing`  | An in-easing made in-out        |
| `anticipate`    | The curve that pulls back first |

```text
reverseEasing(css: string): string
mirrorEasing(css: string): string
anticipate: string
```

`reverseEasing` plays an easing backwards, `mirrorEasing` makes an in-easing in-out, and `anticipate` is the curve that pulls back before it goes. A bezier reversed stays a bezier; any other easing is sampled into a `linear()` ramp.

- `css`: an easing as CSS text. Required.

Both functions return CSS text, and `anticipate` is CSS text. Text that is not an easing throws a `RangeError`.

## Examples

A bezier played backwards, an in-easing made in-out and the curve that pulls back:

```ts
const backwards = reverseEasing(cubicBezier(0.2, 0, 0, 1)) // 'cubic-bezier(1, 0, 0.8, 1)': a bezier stays a bezier
const inOut = mirrorEasing(quadIn) // an in-easing made in-out, sampled into a linear() ramp
const pullBack = anticipate // pulls back first, then overshoots in
```

## Limits

- Reversing `steps` or `hold` with `reverseEasing`, and mirroring them, gives a steep ramp, not a jump, because `linear()` cannot jump. Use `steps(n, 'jump-start')` instead.
