# useMediaQuery()

Whether a media query matches the window, for what a style cannot do: render one structure or another.

## API

```text
import { useMediaQuery } from '@umber-style/react-native'

useMediaQuery(query: string, options?: MediaQueryOptions): boolean
```

`query` is the query with or without `@media`. The component renders again when its answer changes, and a resize that changes no answer renders nothing. What is read is [this subset](../../../docs/react-native.md#what-is-evaluated); anything else is `false`, with a warning in development. A `rem` or `em` in the query is the `remBase` of `configure`. `defaultMatches` of `MediaQueryOptions` (default `false`) is the answer of a render to a string.

It is a direct import: the result of `createStyle` does not have it.

## Examples

One layout or the other:

```tsx
function Layout() {
  const isWide = useMediaQuery('(min-width: 600px)')
  return <Text>{isWide ? 'two columns' : 'one column'}</Text>
}
```
