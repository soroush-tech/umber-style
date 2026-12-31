# useMediaQuery()

Whether a media query matches, for what a style cannot do: render one structure or another.

## API

```text
import { useMediaQuery } from '@umber-style/react'

useMediaQuery(query: string, options?: MediaQueryOptions): boolean
```

`query` is what `matchMedia` takes. The component renders again when the answer changes. `defaultMatches` of `MediaQueryOptions` (default `false`) is the answer on the server and during hydration. It is a hook: the server components build exports it as a client reference.

## Examples

One layout or the other:

```tsx
function Layout() {
  const isWide = useMediaQuery('(min-width: 600px)')
  return <p>{isWide ? 'two columns' : 'one column'}</p>
}
```
