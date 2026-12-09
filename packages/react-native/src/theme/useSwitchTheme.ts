'use client'

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { PAGE_SWITCH_KEY, themeSwitch } from '@umber-style/core/internal'

/** The names of `themes`, the object that a provider was given as `themes`. */
export type SwitchThemeName<Themes> = keyof Themes & string

/** What `useSwitchTheme` returns: the chosen name, and the function that chooses another. */
export type SwitchThemeResult<Themes> = readonly [
  name: SwitchThemeName<Themes> | undefined,
  setTheme: (name: SwitchThemeName<Themes>) => void,
]

/**
 * The switch of a theme set: the name that is chosen, and `setTheme` to choose another. With a `switchKey`
 * it is the switch of the nested provider that was given that key; with none, the switch of the page (the
 * outermost provider that has `themes`). `Themes` is type only: it limits the names; without it any string
 * is taken, and a name that the provider does not have is a warning in development and is ignored. The
 * choice is kept in memory: nothing is stored, and it is undefined until one is chosen. Under a controlled
 * provider (given `theme`) the name is the `theme` prop, and `setTheme` does not change the shown name.
 */
export function useSwitchTheme<Themes extends object = Record<string, unknown>>(
  switchKey: string = PAGE_SWITCH_KEY
): SwitchThemeResult<Themes> {
  const subscribe = useCallback(
    (listener: () => void) => themeSwitch.subscribe(switchKey, listener),
    [switchKey]
  )
  const read = () => themeSwitch.read(switchKey)
  const name = useSyncExternalStore(subscribe, read, read)
  const setTheme = useCallback((next: string) => themeSwitch.set(switchKey, next), [switchKey])
  return useMemo(() => [name, setTheme] as SwitchThemeResult<Themes>, [name, setTheme])
}
