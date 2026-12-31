# Direction

An area in one direction. With the plugin `rtl()` the classes follow it too: see [Right to left](../../../docs/right-to-left.md).

## API

```text
import { Direction } from '@umber-style/react'

<Direction dir="rtl">{children}</Direction>
```

It renders a `div` with that `dir` attribute and `display: contents`, so it takes no space. `DirectionProps` is `dir` (`'ltr'` or `'rtl'`, required) and `children`. It has no context and no hook, so it renders the same in a server component, a server render and the browser.

## Examples

A right-to-left area:

```tsx
const page = (
  <Direction dir="rtl">
    <p>Plan</p>
  </Direction>
)
```
