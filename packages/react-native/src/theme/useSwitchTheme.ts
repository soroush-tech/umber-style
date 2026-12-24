'use client'

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { PAGE_SWITCH_KEY, themeSwitch } from '@umber-style/core/internal'

/** The names of `themes`, the object that a provider was given as `themes`. */
export type SwitchThemeName<Themes> = keyof Themes & string

/** What `useSwitchTheme` returns: the chosen name (`'system'` while the switch follows the device), and the function that chooses another. */
export type SwitchThemeResult<Themes> = readonly [
  name: SwitchThemeName<Themes> | 'system' | undefined,
  setTheme: (name: SwitchThemeName<Themes> | 'system') => void,
]

/** What `useSelectTheme` returns: what `useSwitchTheme` does, and the names to choose from. */
export type SelectThemeResult<Themes> = readonly [
  current: SwitchThemeName<Themes> | 'system' | undefined,
  setTheme: (name: SwitchThemeName<Themes> | 'system') => void,
  themes: readonly (SwitchThemeName<Themes> | 'system')[],
]

/**
 * The switch of a theme set: the name that is chosen, and `setTheme` to choose another. With a `switchKey`
 * it is the switch of the nested provider that was given that key; with none, the switch of the page (the
 * outermost provider that has `themes`). `Themes` is type only: it limits the names; without it any string
 * is taken, and a name that the provider does not have is a warning in development and is ignored. The
 * choice is kept in memory: nothing is stored. Until one is chosen the name is `'system'` for a switch that
 * follows the device (its default is `'system'`), else undefined; `setTheme('system')` goes back to the
 * device. Under a controlled provider (given `theme`) the name is the `theme` prop, and `setTheme` does not
 * change the shown name.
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

/**
 * `useSwitchTheme` for a picker: `[current, setTheme, themes]`, where `themes` are the names of the switch,
 * and `'system'` last when it can follow the device; empty until the provider has mounted.
 */
export function useSelectTheme<Themes extends object = Record<string, unknown>>(
  switchKey: string = PAGE_SWITCH_KEY
): SelectThemeResult<Themes> {
  const [current, setTheme] = useSwitchTheme<Themes>(switchKey)
  const subscribe = useCallback(
    (listener: () => void) => themeSwitch.subscribe(switchKey, listener),
    [switchKey]
  )
  const readNames = () => themeSwitch.readNames(switchKey)
  const themes = useSyncExternalStore(subscribe, readNames, readNames)
  return useMemo(
    () => [current, setTheme, themes] as SelectThemeResult<Themes>,
    [current, setTheme, themes]
  )
}
