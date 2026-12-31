# px(), rem() and the other units

Numbers written with their unit. The names are the same in every binding; React Native gives numbers for most of them, see [values with CSS units](../../../docs/react-native.md#values-with-css-units).

## API

```text
import { px, rem, em, ms, s, deg, turn } from '@umber-style/core'

px(value: number): SharedPx
px(...values: number[]): SharedPx[]
```

Each of the seven takes the same arguments and writes its own unit: `px`, `rem`, `em`, `ms`, `s`, `deg`, `turn`. One value gives a string; several give an array in order; none gives an empty array. Each throws a `TypeError` for a value that is not a number and a `RangeError` for one that is not finite.

## Examples

One value, and several:

```ts
const gap = px(4) // '4px'
const steps = rem(0.5, 1) // ['0.5rem', '1rem']
const tracking = em(-0.05) // '-0.05em'
const duration = ms(200) // '200ms'
const angle = turn(0.25) // '0.25turn'
```
