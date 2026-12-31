# transformValue() and mapValue()

A value worked out of other values, once per frame.

## API

| Name             | What it is                                 |
| ---------------- | ------------------------------------------ |
| `transformValue` | A value that holds what a function returns |
| `mapValue`       | `interpolate` over a value                 |

```text
transformValue(compute: () => number, { unit?, cache? }?): StyleValue
transformValue(compute: () => string, { cache? }?): StyleValue<string>
mapValue(source, inRange: number[], outRange: number[], { clamp?, ease?, unit?, cache? }?): StyleValue
mapValue(source, inRange: number[], outRange: string[], { clamp?, ease?, cache? }?): StyleValue<string>
```

`transformValue(compute, { unit, cache })` is a value that holds what `compute` returns. It finds the values `compute` reads with `get()`, and works it out again, once per frame in the `update` step, after any of them has changed (several changes in one frame are one run, and a chain of derived values settles in one frame). Which values it reads is found on each run, so a branch that reads a value only sometimes is followed. `mapValue(source, inRange, outRange, { clamp, ease, unit, cache })` is `interpolate` over a value. Both write their own variable, like `styleValue`, and `destroy()` also stops listening to their inputs.

- `compute`: returns the number or the text. Required.
- `source`: a value of a number or a percentage; a percentage is read as its number.
- `inRange`, `outRange`: the stops, ascending, the same number of each, at least two.
- `clamp`, `ease`: as for [`interpolate`](evaluate.docs.md). `clamp` is `true` by default; `ease` is none.
- `unit`, `cache`: as for [`styleValue`](styleValue.docs.md).

A value can also hold CSS text: a colour, a length with its unit, a list. `styleValue('2rem')` (any text that is not a percentage) is a value of text: `get()` gives the text, `set(text)` writes it, `getVelocity()` is 0 and the events work. `mapValue(source, inRange, outRange)` takes text outputs and mixes them as `interpolate` does (colours in Oklab, lengths and lists number by number), and `transformValue` makes a value of text when `compute` returns text. The kind of the first result is the kind of the value: a later result of the other kind is a `TypeError`. The text goes into a class rule and into the rule of the variable, so it must be one declaration value: a `TypeError` for `;`, `{`, `}`, `!`, `<`, a backslash, a line break, `/*`, an empty text, and quotes, parentheses or brackets that are not closed.

`mapValue` throws a `RangeError` for ranges that do not pair up.

Types: `AnyStyleValue`, `MapTextOptions`, `MapValueOptions`.

## Examples

A value worked out of two others and one mapped from a scroll position:

```ts
const scroll = styleValue(0, { cache })
const width = styleValue(200, { cache })
const half = transformValue(() => (scroll.get() + width.get()) / 2, { unit: 'px', cache })
const opacity = mapValue(scroll, [0, 300], [1, 0], { cache }) // clamped to 0..1 by default
scroll.set(150) // half and opacity are worked out once, in the next frame
half.destroy() // also stops listening to scroll and width
```

Values of text: a colour mixed, two numbers written as one text, and a length:

```ts
const tint = mapValue(scroll, [0, 300], ['#000', '#fff'], { cache }) // a colour, mixed in Oklab
const gap = transformValue(() => `${across.get()}px ${scroll.get()}px`, { cache })
const line = styleValue('2rem', { cache }) // text is a value too: set('3rem')
```

## Limits

- A value of text takes no `unit` (the text carries its own), and `springValue` and `followValue` stay numeric: they take a number or a percentage as a source, never a text value. A text value is not a source for `mapValue`. Text is checked only as one declaration value, not as a valid value of the property it is used for: a colour the browser does not parse is dropped by the browser, as any invalid value is.
- `transformValue`, `springValue` and `followValue` run on the frame loop: where there are no frames (a server) they keep their first number. A `compute` that has a side effect or reads a value only through another function that hides `get()` is not tracked. `springValue` was checked against a reference in jsdom and in Chromium with a manual clock, not with the page's own frames; its rest is a distance and a speed, so a spring with no damping never rests.
