# CacheProvider and useCache()

Gives a subtree its cache. When to use one is in [The cache and server packages](../../../docs/cache-and-server.md#cacheprovider-a-cache-for-a-subtree).

## API

```text
import { CacheProvider, useCache } from '@umber-style/vue'

h(CacheProvider, { value: cache }, slots)
useCache(): Cache
```

`value` is a cache of `createCache`. Every rule that the components in the slot write goes to it: classes, sheet entries, global rules, keyframes, the root theme and theme classes. Outside a provider the engine's own cache is used. One provider serves every style. `value` is read once, in `setup`: to give the subtree another cache, render another provider (a new `key`).

`useCache`, called in `setup`, returns the cache of the nearest provider, else that of the style's engine. Which options of the engine follow the cache is listed for [React](../../react/src/CacheProvider.docs.md).

## Examples

A subtree with a cache of its own:

```ts
const cache = createCache({ key: 'panel' })
const Label = styled.span({ fontWeight: 700 })

const Prefix = defineComponent({
  setup() {
    const current = useCache()
    return () => h('code', current.prefix)
  },
})

const page = () =>
  h(CacheProvider, { value: cache }, () => [h(Label, null, () => 'Plan'), h(Prefix)])
```

## Limits

- `apply`, `themeClass`, `when` and `whenScheme` do not see a `CacheProvider`.
