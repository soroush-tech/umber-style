'use client'

// A namespace import: the server build exports this module as a client reference, and a server that loads
// that build with no bundler still loads it, with the server build of React, which has no
// `useSyncExternalStore`. So nothing here names a hook until it is called.
import * as React from 'react'
import { PAGE_SWITCH_KEY, themeSwitch } from '@umber-style/core/internal'
import { useGivenName } from '../choices'
import type { SelectThemeResult, SwitchThemeResult } from '../themeTypes'

/** The names of a switch on a server and in the render of a hydration: none, the same array each time. */
const noNames: readonly string[] = []
const readNoNames = () => noNames

/**
 * The switch of a theme set: the name that is chosen, and `setTheme` to choose another. With a `switchKey`
 * it is the switch of the nested provider that was given that key; with none, the switch of the page (the
 * outermost provider that has `themes`). `Themes` (`useSwitchTheme<typeof themes>(key)`) is type only: it
 * limits the names; without it any string is taken, and a name that the provider does not have is a
 * warning in development and is ignored.
 *
 * The name is undefined in a server render and in the render of a hydration, unless the provider of the
 * switch above has a choice of the request for it (a plugin such as `themeCookie()`, or
 * `readThemeChoices()` under Next.js); after it the store holds the
 * stored choice, and every reader gets it. While nothing is chosen the name is the default's (`'system'` for
 * a switch that follows the device by default). `setTheme` stores the choice in `localStorage` (when it can)
 * and writes the attribute: no styled component renders again, only what reads the name (and `useTheme()`
 * under the provider). `setTheme('system')` removes the stored choice and the attribute. Under a controlled provider (given
 * `theme`) the name is the `theme` prop, and `setTheme` stores the choice but does not change the shown name. It uses a hook, so the
 * server-components build exports it as a client reference: a server component can render a client
 * component that calls it, and cannot call it.
 */
export function useSwitchTheme<Themes extends object = Record<string, unknown>>(
  switchKey: string = PAGE_SWITCH_KEY
): SwitchThemeResult<Themes> {
  const subscribe = React.useCallback(
    (listener: () => void) => themeSwitch.subscribe(switchKey, listener),
    [switchKey]
  )
  // On a server and while hydrating: the choice of the request, for a switch of a provider above.
  const given = useGivenName(switchKey)
  const name = React.useSyncExternalStore(
    subscribe,
    () => themeSwitch.read(switchKey),
    () => given
  )
  const setTheme = React.useCallback(
    (next: string) => themeSwitch.set(switchKey, next),
    [switchKey]
  )
  return React.useMemo(() => [name, setTheme] as SwitchThemeResult<Themes>, [name, setTheme])
}

/**
 * `useSwitchTheme` for a picker: `[current, setTheme, themes]`, where `themes` are the names of the switch,
 * and `'system'` last when it can follow the device. `themes` is empty in a server render and in the render of
 * a hydration, where `current` is what `useSwitchTheme` gives there; both are filled once the provider has mounted. A client
 * reference in the server-components build, as `useSwitchTheme` is.
 */
export function useSelectTheme<Themes extends object = Record<string, unknown>>(
  switchKey: string = PAGE_SWITCH_KEY
): SelectThemeResult<Themes> {
  const [current, setTheme] = useSwitchTheme<Themes>(switchKey)
  const subscribe = React.useCallback(
    (listener: () => void) => themeSwitch.subscribe(switchKey, listener),
    [switchKey]
  )
  const themes = React.useSyncExternalStore(
    subscribe,
    () => themeSwitch.readNames(switchKey),
    readNoNames
  )
  return React.useMemo(
    () => [current, setTheme, themes] as SelectThemeResult<Themes>,
    [current, setTheme, themes]
  )
}
