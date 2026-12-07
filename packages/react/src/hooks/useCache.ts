import type { Cache } from '@umber-style/core'
import { useProvidedCache } from '../cache'

/**
 * Makes `useCache` for the cache `readCache` gives (the engine's of the style): the cache of the nearest
 * `CacheProvider` above the component, else that one. It is the cache that `useStyleValue` and the
 * styled components of the style write into.
 */
export function createUseCache(readCache: () => Cache) {
  return function useCache(): Cache {
    return useProvidedCache() ?? readCache()
  }
}
