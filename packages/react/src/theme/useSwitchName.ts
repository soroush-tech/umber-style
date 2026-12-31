'use client'

// A namespace import, as `ProviderScope` has: the server build of React has no hooks, and a server that
// loads this module with it must still load.
import * as React from 'react'
import {
  PAGE_SWITCH_KEY,
  readDeviceDark,
  readSwitchAttribute,
  SYSTEM_THEME,
  themeSwitch,
  watchDeviceScheme,
  type ThemeSetSettings,
} from '@umber-style/core/internal'

/** What a provider tells `useSwitchName` of its switch. */
export interface SwitchName {
  /** The key of the switch it holds: the page's, a nested provider's `switchKey`, or undefined for one that holds none (it follows). */
  readonly key: string | undefined
  /** The settings of its set. */
  readonly set: ThemeSetSettings | undefined
  /** The name the `theme` prop gives: the provider is controlled, and ignores the store. */
  readonly controlled: string | undefined
  /** The choice of the request for this switch: what a server shows, and the render of a hydration. */
  readonly given: string | undefined
  /** The element of a nested provider, which holds its attribute; the page's is `<html>`. */
  readonly element: React.RefObject<Element | null>
}

const none = () => () => {}
const tick = (count: number) => count + 1

/**
 * Whether the device prefers dark, for a provider that follows it (`isFollowing`): it renders again when the
 * device changes. False for one that does not follow, and on a server and in the render of a hydration.
 */
function useDeviceDark(isFollowing: boolean): boolean {
  return React.useSyncExternalStore(
    isFollowing ? watchDeviceScheme : none,
    () => isFollowing && readDeviceDark(),
    () => false
  )
}

/**
 * The name that the switch of a provider shows, or undefined while none is chosen (the provider shows its
 * default), `'system'` while it follows the device; and whether that device is dark. The name is the `theme` prop of a controlled provider,
 * else the name in the store; in a server render and in the render of a hydration it is `given`, the choice of
 * the request (undefined without one), so the markup is the one the server sent.
 *
 * In the layout phase of the first commit, before the first paint, it registers the switch with the store
 * and, unless controlled, takes the stored choice, else (for a switch with a named default) the name that the
 * element has. A page with no script therefore paints the stored choice at once. The switch of the page also
 * writes on `<html>` the chosen name, else the default; while it follows the device it removes the attribute
 * (a `'system'` default) or writes `system`, which the CSS follows (a named default). A nested provider
 * renders its own.
 *
 * Where the request had a choice that is not what the browser holds, it renders again in the same phase.
 */
export function useSwitchName({
  key,
  set,
  controlled,
  given,
  element,
}: SwitchName): readonly [name: string | undefined, isDeviceDark: boolean] {
  const subscribe = React.useCallback(
    (listener: () => void) => (key === undefined ? none() : themeSwitch.subscribe(key, listener)),
    [key]
  )
  const stored = React.useSyncExternalStore(
    subscribe,
    () => (key === undefined ? undefined : themeSwitch.readChosen(key)),
    () => given
  )
  const [, rerender] = React.useReducer(tick, 0)
  const attribute = set?.attribute
  const names = set?.names
  const storageKey = set?.storageKey
  const defaultName = set?.defaultTheme
  const isSystem = defaultName === SYSTEM_THEME
  const canFollow = set?.system !== undefined
  // The choice that the first render showed, where it was a hydration.
  const hydrated = React.useRef(given)
  React.useLayoutEffect(() => {
    if (key === undefined || names === undefined) return
    // What was rendered: registering a switch that follows the device already changes it to `'system'`.
    const before = themeSwitch.readChosen(key)
    const off = themeSwitch.register(key, {
      names,
      storageKey: storageKey as string,
      isSystem,
      defaultName,
      canFollow,
      ...(controlled !== undefined && { controlled }),
    })
    if (controlled === undefined) {
      const target = key === PAGE_SWITCH_KEY ? document.documentElement : element.current
      themeSwitch.adopt(key, target, attribute as string)
      // `useSyncExternalStore` subscribes in a passive effect, which may run after the paint: this renders
      // the name that was just taken now, in the same commit.
      // The render of a hydration showed the choice of the request, which the store may not hold.
      const chosen = themeSwitch.readChosen(key)
      const shown = hydrated.current
      if (chosen !== before || (shown !== undefined && shown !== chosen)) rerender()
    }
    return off
  }, [
    key,
    names,
    storageKey,
    isSystem,
    defaultName,
    canFollow,
    attribute,
    controlled,
    element,
    rerender,
  ])
  const name = controlled ?? stored
  const isDeviceDark = useDeviceDark(name === SYSTEM_THEME)
  // `<html>` always holds a name, the chosen one else the default, but while a system default follows the
  // device. The store is read, not `name`: it holds what was just taken before the render that shows it.
  React.useLayoutEffect(() => {
    if (key !== PAGE_SWITCH_KEY) return
    const root = document.documentElement
    const written = readSwitchAttribute(set as ThemeSetSettings, themeSwitch.readChosen(key))
    if (written === undefined) root.removeAttribute(attribute as string)
    else root.setAttribute(attribute as string, written)
  }, [key, name, set, attribute])
  return [name, isDeviceDark]
}
