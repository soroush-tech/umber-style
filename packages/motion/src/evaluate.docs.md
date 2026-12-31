# Calculation for JavaScript

The browser runs the CSS. These names do the same calculation in script.

## API

| Name                        | What it is                                     |
| --------------------------- | ---------------------------------------------- |
| `evaluate`                  | The progress of an easing at a time            |
| `progressAt`                | The timing model of an effect                  |
| `mix`, `interpolate`        | Mixing values and mapping a range onto another |
| `clamp`, `progress`, `wrap` | The helpers they are made of                   |

```text
evaluate(easing: Easing | string, t: number, isBefore?: boolean): number
progressAt(timing: Timing, localTime: number): IterationProgress | undefined
mix(from: number, to: number, amount: number): number
mix(from: string, to: string, amount: number): string
interpolate(inRange: number[], outRange: number[] | string[], { clamp?, ease? }?): (value) => number | string
clamp(min: number, max: number, value: number): number
progress(from: number, to: number, value: number): number
wrap(min: number, max: number, value: number): number
```

For a value you need in script (a test, a canvas, a platform with no CSS), the package has the calculation the other way.

`evaluate(easing, t)` is the progress of an easing at `t` (an easing description or CSS text; `t` is held to 0..1, the answer is not: a spring leaves 0..1 on purpose). `isBefore` (default `false`) is the before flag a `steps()` easing reads. It throws a `TypeError` for text that is not an easing.

`progressAt(timing, localTime)` is the Web Animations timing model: it says which iteration an effect is in and how far through, or `undefined` where it does not apply. It returns `{ iteration, progress, isBefore }` and throws nothing. `timing` takes `delay` (default 0), `endDelay` (0), `duration` (0), `iterations` (1), `iterationStart` (0), `direction` (`normal`), `fill` (`none`) and `playbackRate` (1).

`mix(from, to, amount)` mixes numbers, strings with the same text around their numbers (lengths, percentages, lists), and two colours (hex, `rgb()`, `hsl()`), which mix in Oklab. It throws a `TypeError` for anything else.

`interpolate(inRange, outRange, { clamp, ease })` maps piecewise between stops. `inRange` ascends and matches `outRange` one to one, with at least two. `clamp` (default `true`) keeps a value outside the input range at the nearest end; `ease` shapes the progress inside each segment, and is a function of 0..1, an easing or CSS easing text (default: none). It throws a `RangeError` for ranges that do not pair up.

`clamp`, `progress` and `wrap` are the three helpers they are made of: `value` held between `min` and `max`; how far `value` is from `from` towards `to` (a step where the two are equal); and `value` folded into `[min, max)`. They throw nothing.

Types: `FillMode`, `InterpolateOptions`, `IterationProgress`, `PlayDirection`, `Timing`.

## Examples

The progress of two easings, and of an effect part-way through:

```ts
evaluate(easeInOut, 0.5) // 0.5
evaluate(spring({ stiffness: 170, damping: 26, mass: 1 }), 0.3) // the progress of the spring at 30%

// Iteration 1 of a 1 s animation that alternates, 1.5 s in, is halfway back.
progressAt({ duration: 1000, iterations: 2, direction: 'alternate', fill: 'forwards' }, 1500)
// { iteration: 1, progress: 0.5, isBefore: false }
progressAt({ duration: 1000, delay: 500 }, 200) // undefined: it does not apply yet
```

Numbers, text and colours mixed, a range mapped onto another, and the three helpers:

```ts
mix(0, 10, 0.25) // 2.5
mix('0px 10px', '4px 20px', 0.5) // '2px 15px': the text around the numbers must match
mix('#000000', '#ffffff', 0.5) // 'rgb(99, 99, 99)': colours mix in Oklab

const opacity = interpolate([0, 100], [0, 1])
opacity(50) // 0.5
opacity(200) // 1: clamped to the ends unless { clamp: false }

clamp(0, 1, 2) // 1
progress(10, 20, 15) // 0.5
wrap(0, 360, 370) // 10
```

## Limits

- `evaluate` solves a physics curve on each call. For a value every frame, use the CSS string and let the browser run it.
- `progressAt` does not drive a scroll or view timeline: it needs the geometry of a scroller, which this package does not have. The caller converts a clock to a local time.
- `mix` has no rule for text whose surrounding text differs (`'1px'` with `'2em'`): it throws a `TypeError`. Named colours (`red`) are not colours to `mix`: give hex, `rgb()` or `hsl()`.
