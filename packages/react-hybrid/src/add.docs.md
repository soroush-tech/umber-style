# Shared arithmetic, units, at() and state()

The helpers of shared code. Each is the one of the platform at run time, typed for both.

## API

```text
import { add, subtract, multiply, divide, negate, alpha } from '@umber-style/react-hybrid'
import { px, rem, em, ms, s, deg, turn, at, state } from '@umber-style/react-hybrid'

add(...values), subtract(value, ...values)    // one unit for all
multiply(value, factor), divide(value, divisor), negate(value)
alpha(color: string, opacity: number): string
px(value), rem(value), em(value), ms(value), s(value), deg(value), turn(value)
at(key, style): { [key]: style }
state(name: 'hovered' | 'pressed' | 'focused' | 'disabled'): `@state ${name}`
```

A token is typed as the number it is on React Native; on the web it is a `var()` reference and the result is a CSS `calc()`. The unit helpers take several values and return a list. `rem`, `em`, `s`, `deg` and `turn` values keep their unit through the arithmetic in the types.

`at` takes a shared style for a state or color scheme key, and a web style for any other key, which goes in `web`.

What each gives on a platform: [core arithmetic](../../core/src/add.docs.md), [units](../../core/src/px.docs.md), [`alpha`](../../core/src/alpha.docs.md) and [`state` and `at`](../../core/src/state.docs.md) on the web; [arithmetic](../../react-native/src/add.docs.md), [units](../../react-native/src/px.docs.md), [`alpha`](../../react-native/src/alpha.docs.md) and [`at`](../../react-native/src/at.docs.md) on React Native.

## Examples

A sum, a length and a color:

```tsx
const gap = add(8, 4) // 12 on React Native, calc(8px + 4px) on the web
const title = rem(1.25) // 20 on React Native, '1.25rem' on the web
const shade = alpha('#1b5fd1', 0.5) // rgba() on React Native, a color mix on the web
```

## Limits

- `alpha` is a `color-mix()` on the web and `rgba()` on React Native, where a named color keeps no opacity. The type says `string` for both, while the web value is an object whose `toString()` is the CSS text.
