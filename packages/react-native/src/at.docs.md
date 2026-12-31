# at()

A computed key as an object that a native style can spread, checked as a style.

## API

```text
import { at } from '@umber-style/react-native'

at(key: NestedKey, style): { [key]: style }
```

`key` is a media query, a `state()` key, a `&[data-name]` key or another at-rule or selector. A key that the platform's style does not have, at any depth of `style`, is a type error.

## Examples

A state and a media query:

```tsx
const Card = styled(View)({
  opacity: 1,
  ...at(state('pressed'), { opacity: 0.6 }),
  ...at('@media (min-width: 600px)', { padding: 16 }),
})
```
