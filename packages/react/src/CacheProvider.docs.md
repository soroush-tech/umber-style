# CacheProvider and useCache()

Gives a subtree its cache. When to use one, and the server registry, are in [The cache and server packages](../../../docs/cache-and-server.md#cacheprovider-a-cache-for-a-subtree).

## API

```text
import { CacheProvider, useCache } from '@umber-style/react'

<CacheProvider value={cache}>{children}</CacheProvider>
useCache(): Cache
```

`CacheProviderProps` is `value`, a cache of `createCache`, and `children`. Every rule that the components below write goes to it: classes, sheet entries, global rules, keyframes, the root theme and theme classes. Outside a provider the engine's own cache is used. Under it no `<style>` element is rendered on a server: the app sends the rules itself. One provider serves every style.

`useCache` returns the cache of the nearest provider, else that of the style's engine. In the server components build it is a plain function that returns the engine's cache.

Under a provider the engine of the style writes over the given cache:

| Option                                                                      | Follows                       |
| --------------------------------------------------------------------------- | ----------------------------- |
| `rawKeys`, `lengthKeys`, `timeKeys`, `modes`, `registered`, `alwaysDeclare` | the style                     |
| `hasValueRepair`, `hasColorFallbacks`, `hasBaseClass`                       | the style                     |
| `hasDevChecks`                                                              | both: each for its own checks |
| `prefix`, `suffix`, `hasLabels`, `hasLayers`, `hasPruning`, `hasScope`      | the cache                     |
| `speedy`, `sheet`, `onInsert`                                               | the cache                     |

## Examples

A subtree with a cache of its own:

```tsx
const cache = createCache({ key: 'panel' })
const Label = styled.span({ fontWeight: 700 })

function Prefix() {
  return <code>{useCache().prefix}</code>
}

const page = (
  <CacheProvider value={cache}>
    <Label>Plan</Label>
    <Prefix />
  </CacheProvider>
)
```

## Limits

- `apply`, `themeClass`, `when` and `whenScheme` are not hooks and do not see a `CacheProvider`.
- The server components build has no `CacheProvider` context: the export there is a client reference.
