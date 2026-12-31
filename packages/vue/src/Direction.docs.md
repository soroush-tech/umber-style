# Direction

An area in one direction. With the plugin `rtl()` the classes follow it too: see [Right to left](../../../docs/right-to-left.md).

## API

```text
import { Direction } from '@umber-style/vue'

h(Direction, { dir: 'rtl' }, slots)
```

It renders its default slot in a `div` with that `dir` attribute and `display: contents`, so it takes no space. `DirectionProps` is `dir` (`'ltr'` or `'rtl'`, required). It provides nothing.

## Examples

A right-to-left area:

```ts
const page = () => h(Direction, { dir: 'rtl' }, () => h('p', 'Plan'))
```

## Limits

- The Vue binding has not been run with `rtl()` in a browser or an app.
