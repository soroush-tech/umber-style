'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { themeSwitch, type ThemeSetSettings } from '@umber-style/core/internal'

/** What a provider tells `useSwitchName` of its switch. */
export interface SwitchName {
  /** The key of the switch it holds: the page's, a nested provider's `switchKey`, or undefined for one that holds none (it follows). */
  readonly key: string | undefined
  /** The settings of its set. */
  readonly set: ThemeSetSettings | undefined
  /** The name the `theme` prop gives: the switch shows it whatever is chosen. */
  readonly controlled: string | undefined
}

const none = () => () => {}

/**
 * The name chosen in the switch of a provider, or undefined while none is. The store is in memory: there
 * is no attribute to read and nothing is stored. It registers the switch with the store after the first
 * commit, and gives the name back once the store holds one that the set has.
 */
export function useSwitchName({ key, set, controlled }: SwitchName): string | undefined {
  const subscribe = useCallback(
    (listener: () => void) => (key === undefined ? none() : themeSwitch.subscribe(key, listener)),
    [key]
  )
  const read = () => (key === undefined ? undefined : themeSwitch.read(key))
  const stored = useSyncExternalStore(subscribe, read, read)
  const names = set?.names
  const storageKey = set?.storageKey
  useEffect(() => {
    if (key === undefined || names === undefined) return
    return themeSwitch.register(key, {
      names,
      storageKey: storageKey as string,
      ...(controlled !== undefined && { controlled }),
    })
  }, [key, names, storageKey, controlled])
  return set !== undefined && stored !== undefined && set.names.includes(stored)
    ? stored
    : undefined
}
