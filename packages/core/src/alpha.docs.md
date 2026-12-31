# alpha()

A colour at an opacity, also for a colour that is a variable.

## API

```text
import { alpha, isAlphaColor } from '@umber-style/core'

alpha(color: string, opacity: number): AlphaColor | string
isAlphaColor(value: unknown): value is AlphaColor
```

`alpha` returns `color` at an opacity of 1 and `'transparent'` at 0. Between them it returns an `AlphaColor`: `value` is `color-mix(in srgb, <color> <n>%, transparent)`, `fallback` is `rgba()` for a colour that can be read (hex, `rgb()`, `rgba()`), else the colour itself, and it prints as `value`. As the whole value of a property both are written, the fallback first; inside a longer string only `value` is.

It throws a `TypeError` for a colour that is not a string or an opacity that is not a number, and a `RangeError` for an opacity outside 0 to 1.

## Examples

What the rule holds, and what a string holds:

```ts
const soft = alpha('#ff0000', 0.5)
const cache = createCache({ sheet: createMemorySheet() })
const name = cache.css({ color: soft })
// color:rgba(255, 0, 0, 0.5);color:color-mix(in srgb, #ff0000 50%, transparent);

const isMix = isAlphaColor(soft) // true
const border = `1px solid ${soft}` // the color-mix() form alone
```
