'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { SYSTEM_THEME, themeSwitch, type ThemeSetSettings } from '@umber-style/core/internal'
import { platformAppearance } from '../native'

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
 * The platform's color scheme for a provider that follows it (`isFollowing`): it renders again when the
 * scheme changes. Undefined, with no listener, for one that does not follow.
 */
export function useDeviceScheme(isFollowing: boolean) {
  const subscribe = useCallback(
    (listener: () => void) => {
      if (!isFollowing) return () => {}
      const subscription = platformAppearance.addChangeListener(listener)
      return () => subscription.remove()
    },
    [isFollowing]
  )
  const read = () => (isFollowing ? platformAppearance.getColorScheme() : undefined)
  return useSyncExternalStore(subscribe, read, read)
}

/**
 * The name chosen in the switch of a provider, or undefined while none is (the switch follows the device, or
 * shows its default). The store is in memory: there is no attribute to read and nothing is stored. It
 * registers the switch with the store after the first commit, and gives the name back once the store holds one
 * that the set has, or `'system'` while it follows the device.
 */
export function useSwitchName({ key, set, controlled }: SwitchName): string | undefined {
  const subscribe = useCallback(
    (listener: () => void) => (key === undefined ? none() : themeSwitch.subscribe(key, listener)),
    [key]
  )
  const read = () => (key === undefined ? undefined : themeSwitch.readChosen(key))
  const stored = useSyncExternalStore(subscribe, read, read)
  const names = set?.names
  const storageKey = set?.storageKey
  const defaultName = set?.defaultTheme
  const isSystem = defaultName === SYSTEM_THEME
  const canFollow = set?.system !== undefined
  useEffect(() => {
    if (key === undefined || names === undefined) return
    return themeSwitch.register(key, {
      names,
      storageKey: storageKey as string,
      isSystem,
      defaultName,
      canFollow,
      ...(controlled !== undefined && { controlled }),
    })
  }, [key, names, storageKey, isSystem, defaultName, canFollow, controlled])
  if (set === undefined || stored === undefined) return undefined
  return stored === SYSTEM_THEME || set.names.includes(stored) ? stored : undefined
}
