# add(), subtract(), multiply(), divide() and negate()

Arithmetic on tokens, which are references such as `var(--space-2)` and not numbers. See [Tokens](../../../docs/tokens.md).

## API

```text
import { add, subtract, multiply, divide, negate } from '@umber-style/core'

add(...values: Operand[]): Operand
subtract(value: Operand, ...values: Operand[]): Operand
multiply(value: Operand, factor: number): Operand
divide(value: Operand, divisor: number): Operand
negate(value: Operand): Operand
type Operand = string | number
```

Numbers give a number. Lengths of one unit give a length. Anything else gives a `calc()` that the browser computes, in which a number is a length in `px`. A value of `useStyleValue` is taken as its reference. A factor of 0 gives `0`, with the unit kept for `em`, `s`, `deg` and `turn`.

Each throws a `TypeError` for a value that is not a string or a number, or is an `alpha()` result, and a `RangeError` for a number that is not finite. `divide` throws a `RangeError` for a divisor of 0.

## Examples

What each gives:

```ts
const double = multiply('var(--space-2)', 2) // 'calc(var(--space-2) * 2)'
const half = divide('16px', 2) // '8px'
const sum = add('var(--space-2)', 4) // 'calc(var(--space-2) + 4px)'
const rest = subtract('100%', '2rem') // 'calc(100% - 2rem)'
const pull = negate('var(--space-2)') // 'calc(var(--space-2) * -1)'
```
