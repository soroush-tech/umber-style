# markValue()

A value of a style that only the plugins of a cache read, or that joins with what the element already has.

## API

```text
import { markValue } from '@umber-style/core'

markValue(mark: string, values: Record<string, string | number>, handler?: MarkedValue['handler'], composition?: ValueComposition): MarkedValue
```

- `mark`: the kind of value; the plugin that reads it knows it by this name.
- `values`: one value for each variant. A plugin gets each as the text of a declaration.
- `handler` (default none): a [`CachePlugin`](CachePlugin.docs.md) that is asked when no configured plugin reads the mark. With neither, nothing is written for the property. `hasBrowserEffect` and `browserEffect` are below.
- `composition` (default none): `finish(merged)` returns the style compiled in place of the merged style that holds the value; `carry(earlier)` is given what the classes under this one compile to and returns the style to put in front.

`MarkedValue<V>` is `mark`, `values`, `handler` and the two functions of `ValueComposition`.

The rules of a composing value:

- Put it at the top level of a style. In a nested block it is not composed, and the development checks say so.
- Give each value a key of its own, so that two in one element both stay.
- What `carry` and `finish` do must follow from the mark and the values, since classes are named by those. Neither may change what it is given.
- Only classes are composed: not global styles, `keyframes` or the styles of React Native.

A handler that does something in the browser sets `hasBrowserEffect: true`; a [build plugin](../../../docs/vite.md#what-stays-at-run-time) then leaves a base that is a function and holds the value to the browser. Under the `react-server` condition it also gives `browserEffect`, a client component that the server build of `@umber-style/react` renders after each element whose styles hold the value.

## Examples

A value that adds a name to the `fontFamily` list:

```ts
const value = markValue('add', { name: 'b' }, undefined, {
  finish: ({ fontFamily, '--add': _value, ...rest }) => ({
    ...rest,
    fontFamily: `${String(fontFamily)}, b`,
  }),
})
const cache = createCache({ sheet: createMemorySheet() })
const name = cache.css({ fontFamily: 'A', '--add': value as never })
```
