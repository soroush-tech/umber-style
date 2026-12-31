# add(), subtract(), multiply(), divide() and negate()

Arithmetic on the values of the theme, with real numbers as the result. See [Arithmetic that keeps a unit](../../../docs/tokens.md#arithmetic-that-keeps-a-unit).

## API

```text
import { add, subtract, multiply, divide, negate } from '@umber-style/react-native'

add(...values): result
subtract(value, ...values): result
multiply(value, factor: number): result
divide(value, divisor: number): result
negate(value): result
```

A value (`Operand`) is a number, a numeric string (`'8'`, `'8px'`, `'1rem'`), a percentage (`Percent`), `em` or degrees. The result is a number; a percentage, `em` and degrees keep their unit. `rem` is its number times the `remBase` of `configure`, else 16.

They throw a `TypeError` for a value they cannot compute, for units that do not mix and for a factor that is not a number, and a `RangeError` for a number that is not finite and for a divisor of 0.

## Examples

A sum, a half and a negative margin:

```tsx
const gap = add(8, 4, 4) // 16
const half = multiply('50%', 0.5) // '25%'
const pull = negate(em(0.5)) // '-0.5em'
```

## Limits

- The `remBase` of a `createStyle` is not seen: with one there only, a `rem` operand is computed with 16.
