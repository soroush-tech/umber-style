# alpha()

A color at an opacity, as one color string.

## API

```text
import { alpha } from '@umber-style/react-native'

alpha(color: string, opacity: number): string
```

`1` returns the color and `0` returns `'transparent'`. Between them it returns `rgba(r, g, b, a)` for a color it can read (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `rgba()` with numbers), and any other color as it is. It throws a `TypeError` for a color that is not a string or an opacity that is not a number, and a `RangeError` for an opacity outside 0 to 1.

## Examples

A color it can read and one it cannot:

```tsx
const shade = alpha('#1b5fd1', 0.5) // 'rgba(27, 95, 209, 0.5)'
const named = alpha('red', 0.5) // 'red'
```

## Limits

- A named color or `hsl()` keeps no opacity. Use a hex or `rgb()` color where it must hold on the web and here.
