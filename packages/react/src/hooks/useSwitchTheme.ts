'use client'

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { PAGE_SWITCH_KEY, themeSwitch } from '@umber-style/core/internal'
import type { SwitchThemeResult } from '../themeTypes'

/**
 * The switch of a theme set: the name that is chosen, and `setTheme` to choose another. With a `switchKey`
 * it is the switch of the nested provider that was given that key; with none, the switch of the page (the
 * outermost provider that has `themes`). `Themes` (`useSwitchTheme<typeof themes>(key)`) is type only: it
 * limits the names; without it any string is taken, and a name that the provider does not have is a
 * warning in development and is ignored.
 *
 * The name is undefined in a server render and in the render of a hydration; after it the store holds the
 * name that the script put on the element before the first paint, and every reader gets it. `setTheme`
 * stores the choice in `localStorage` (when it can) and writes the attribute: no styled component renders
 * again, only what reads the name (and `useTheme()` under the provider). Under a controlled provider (given
 * `theme`) the name is the `theme` prop, and `setTheme` stores the choice but does not change the shown name. It uses a hook, so it is not in
 * the server-components build.
 */
export function useSwitchTheme<Themes extends object = Record<string, unknown>>(
  switchKey: string = PAGE_SWITCH_KEY
): SwitchThemeResult<Themes> {
  const subscribe = useCallback(
    (listener: () => void) => themeSwitch.subscribe(switchKey, listener),
    [switchKey]
  )
  const name = useSyncExternalStore(
    subscribe,
    () => themeSwitch.read(switchKey),
    () => undefined
  )
  const setTheme = useCallback((next: string) => themeSwitch.set(switchKey, next), [switchKey])
  return useMemo(() => [name, setTheme] as SwitchThemeResult<Themes>, [name, setTheme])
}
