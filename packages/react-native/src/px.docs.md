# px(), rem(), em(), ms(), s(), deg() and turn()

Values with units, as React Native takes them. The web helpers of the same names give CSS text; a shared style takes either. See [values with CSS units](../../../docs/react-native.md#values-with-css-units).

## API

```text
import { px, rem, em, ms, s, deg, turn } from '@umber-style/react-native'

px(value): number          // px(4) is 4
rem(value): number         // times the remBase of configure, else 16
em(value): SharedEm        // '-0.05em', read by a styled component
ms(value): number          // milliseconds
s(value): number           // milliseconds too: s(0.2) is 200
deg(value): `${number}deg`
turn(value): `${number}deg`  // turn(0.25) is '90deg'
```

Each takes several values and returns them as a list in order. They throw a `TypeError` for a value that is not a number and a `RangeError` for one that is not finite. `SharedEm` is the type of an `em`.

## Examples

Lengths, durations and angles:

```tsx
const sizes = px(4, 8) // [4, 8]
const title = rem(1.25) // 20 with the default remBase
const durations = [ms(200), s(0.2)] // [200, 200]
const angles = [deg(45), turn(0.25)] // ['45deg', '90deg']
```

## Limits

- `rem()` reads the `remBase` of `configure`, not that of a `createStyle`.
- An `em` is read by a styled component and nowhere else: in a style given to a plain `View` or `Text` it reaches the platform as text.
