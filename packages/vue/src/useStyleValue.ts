import { onBeforeMount, onBeforeUnmount, useId } from 'vue'
import { type Cache, type LivePercent } from '@umber-style/core'
import {
  createLiveValue,
  declareLiveValue,
  hashString,
  writeLiveValue,
  type LiveRule,
} from '@umber-style/core/internal'
import { injectCache } from './CacheProvider'
import type { StyleValueRef } from './types'

/**
 * Makes `useStyleValue` for the cache `readCache` gives (the engine's), or the one of a `CacheProvider`
 * above. It is called in `setup`: the value is made with a variable named from Vue's `useId`, so the
 * server and the browser name it alike, its rule is declared just before the component is mounted, with the
 * number it holds then, and removed before it unmounts. Setting `value` changes the declaration in
 * place, and renders nothing: the value is not reactive.
 */
export function createUseStyleValue(readCache: () => Cache) {
  function useStyleValue(initial: number, unit?: string): StyleValueRef
  function useStyleValue(initial: LivePercent): StyleValueRef<LivePercent>
  function useStyleValue(initial: number | LivePercent, unit?: string) {
    const cache = injectCache() ?? readCache()
    const value = createLiveValue(
      `--${cache.prefix}-value-${hashString(useId() as string)}`,
      initial,
      unit
    )
    let rule: LiveRule | undefined
    // Before the component is mounted, so that the elements it renders find the value when their refs are set.
    onBeforeMount(() => {
      rule = declareLiveValue(cache, value)
    })
    onBeforeUnmount(() => {
      ;(rule as LiveRule).remove()
      rule = undefined
    })
    // The shape of a ref: `value` reads what the value holds and sets it.
    return Object.defineProperty(value, 'value', {
      get: () => value.get(),
      set: (next: number | LivePercent) => {
        const text = writeLiveValue(value, next)
        rule?.set(text)
      },
    })
  }
  return useStyleValue
}
