# CacheProvider

The name of the web's cache provider, so that one source compiles for both platforms.

## API

```text
import { CacheProvider } from '@umber-style/react-native'

<CacheProvider value={cache}>{children}</CacheProvider>
```

It renders its `children`. `value` (`CacheProviderProps`), a cache of the web, is not read: React Native writes no CSS. It is a direct import: the result of `createStyle` does not have it, and there is no `useCache`.

## Examples

A shared tree on a phone:

```tsx
const cache = createCache({ key: 'panel' })

// The children as they are: the cache is not read.
const page = (
  <CacheProvider value={cache}>
    <Text>Plan</Text>
  </CacheProvider>
)
```
