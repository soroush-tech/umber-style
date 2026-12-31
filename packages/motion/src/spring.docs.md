# Easing values

An easing is a CSS string: the value of `animation-timing-function` or `transition-timing-function`. These names make one, and read and write its description.

## API

| Name                                      | What it is                                               |
| ----------------------------------------- | -------------------------------------------------------- |
| `cubicBezier`, `steps`, `linear`, `hold`  | Easings with a CSS spelling of their own, as CSS strings |
| `spring`, `bounce`, `wiggle`, `overshoot` | Physics easings, sampled into a `linear()` ramp          |
| `toCss`, `fromCss`                        | An easing description to CSS and back                    |

```text
cubicBezier(x1: number, y1: number, x2: number, y2: number): string
steps(count: number, position?: StepPosition): string
linear(points: (number | { value: number; at?: number })[]): string
hold: string
spring({ stiffness, damping, mass }): string
bounce({ bounces, damping, mass }): string
wiggle({ wiggles, damping, mass }): string
overshoot({ damping, mass }): string
toCss(easing: Easing): string
fromCss(css: string): Easing | undefined
```

An easing is a CSS string: the value of `animation-timing-function` or `transition-timing-function`. It is not an object and not a function, so it goes into a style as it is, the class cache writes it into a rule unchanged, and a test compares it as text.

There are eight kinds. Four have a CSS spelling of their own: `cubicBezier`, `steps`, `linear` and `hold`. Four are physics (`spring`, `bounce`, `wiggle`, `overshoot`): the curve is sampled into a `linear()` ramp, so a browser needs no script to play it. An easing has no duration of its own: the length of the animation is the duration, and the physics numbers shape the curve inside it. The same call returns the same string, so the sampling is done once.

- `x1`, `y1`, `x2`, `y2`: the two control points of the bezier. `x1` and `x2` are held to 0..1. No defaults.
- `count`: how many steps. `position`: where the jumps are, `'jump-start'`, `'jump-end'`, `'jump-none'` or `'jump-both'`. Default `'jump-end'`.
- `points`: two or more stops, each a number or `{ value, at }`.
- `stiffness`, `damping`, `mass`, `bounces`, `wiggles`: the numbers of the physics curve. All are required.

Each returns CSS text. `linear()` throws a `RangeError` for fewer than two stops. The others throw nothing.

### `toCss` and `fromCss`

`toCss` writes the description of an easing (the shape the design studio stores: a `kind` tag and camelCase fields) as CSS, and `fromCss` reads CSS back. Text that is not an easing gives `undefined`: a refusal is a value, not an exception.

Types: `BezierEasing`, `BounceEasing`, `Easing`, `HoldEasing`, `LinearEasing`, `LinearPoint`, `LinearStopInput`, `OvershootEasing`, `PhysicsEasing`, `SpringEasing`, `StepPosition`, `StepsEasing`, `WiggleEasing`.

## Examples

Every kind of easing, and the text some of them make:

```ts
const standard = cubicBezier(0.2, 0, 0, 1) // 'cubic-bezier(0.2, 0, 0, 1)'
const quarters = steps(4) // 'steps(4, jump-end)'
const flat = hold // 'steps(1, end)': the value of a keyframe until the next one
const ramp = linear([0, { value: 0.8, at: 0.5 }, 1]) // a linear() ramp
const settle = spring({ stiffness: 170, damping: 26, mass: 1 }) // sampled into a linear() ramp
const drop = bounce({ bounces: 3, damping: 35, mass: 1 })
const shake = wiggle({ wiggles: 3, damping: 20, mass: 1 })
const past = overshoot({ damping: 20, mass: 1 })
```

A physics easing in a style, where the duration is the length of the animation:

```ts
const style = {
  animationName: fade,
  animationDuration: 600,
  animationTimingFunction: spring({ stiffness: 170, damping: 26, mass: 1 }),
}
```

### Reading and writing the description

A description written as CSS, and CSS read back, with what is refused:

```ts
toCss({ kind: 'bezier', x1: 0.2, y1: 0, x2: 0, y2: 1 }) // 'cubic-bezier(0.2, 0, 0, 1)'
fromCss('ease-in') // { kind: 'bezier', x1: 0.42, y1: 0, x2: 1, y2: 1 }
fromCss('steps(1, jump-end)') // { kind: 'hold' }
fromCss('wobble') // undefined: a refusal is a value, not an exception
```
