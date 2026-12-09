'use client'

// A namespace import, as `ProviderScope` has: the server build of React has no hooks, and a server that
// loads this module with it must still load.
import * as React from 'react'
import { PAGE_SWITCH_KEY, themeSwitch, type ThemeSetSettings } from '@umber-style/core/internal'

/** What a provider tells `useSwitchName` of its switch. */
export interface SwitchName {
  /** The key of the switch it holds: the page's, a nested provider's `switchKey`, or undefined for one that holds none (it follows). */
  readonly key: string | undefined
  /** The settings of its set. */
  readonly set: ThemeSetSettings | undefined
  /** The name the `theme` prop gives: the provider is controlled, and ignores the store. */
  readonly controlled: string | undefined
  /** The element of a nested provider, which holds its attribute; the page's is `<html>`. */
  readonly element: React.RefObject<Element | null>
}

const none = () => () => {}
const tick = (count: number) => count + 1

/**
 * The name that the switch of a provider shows, or undefined while none is chosen (the provider shows its
 * default). It is the `theme` prop of a controlled provider, else the name in the store: undefined in a server
 * render and in the render of a hydration, so the markup is the one the server sent.
 *
 * In the layout phase of the first commit, before the first paint, it registers the switch with the store
 * and, unless controlled, takes the stored choice, else the name that the script put on the element. A page
 * with no script therefore paints the stored choice at once. The switch of the page also writes the name on
 * `<html>`, once there is one; a nested provider renders its own attribute.
 */
export function useSwitchName({ key, set, controlled, element }: SwitchName): string | undefined {
  const subscribe = React.useCallback(
    (listener: () => void) => (key === undefined ? none() : themeSwitch.subscribe(key, listener)),
    [key]
  )
  const stored = React.useSyncExternalStore(
    subscribe,
    () => (key === undefined ? undefined : themeSwitch.read(key)),
    () => undefined
  )
  const [, rerender] = React.useReducer(tick, 0)
  const attribute = set?.attribute
  const names = set?.names
  const storageKey = set?.storageKey
  React.useLayoutEffect(() => {
    if (key === undefined || names === undefined) return
    const off = themeSwitch.register(key, {
      names,
      storageKey: storageKey as string,
      ...(controlled !== undefined && { controlled }),
    })
    if (controlled === undefined) {
      const target = key === PAGE_SWITCH_KEY ? document.documentElement : element.current
      const before = themeSwitch.read(key)
      themeSwitch.adopt(key, target, attribute as string)
      // `useSyncExternalStore` subscribes in a passive effect, which may run after the paint: this renders
      // the name that was just taken now, in the same commit.
      if (themeSwitch.read(key) !== before) rerender()
    }
    return off
  }, [key, names, storageKey, attribute, controlled, element, rerender])
  const name = controlled ?? stored
  React.useLayoutEffect(() => {
    if (key === PAGE_SWITCH_KEY && name !== undefined) {
      document.documentElement.setAttribute(attribute as string, name)
    }
  }, [key, name, attribute])
  return name
}
