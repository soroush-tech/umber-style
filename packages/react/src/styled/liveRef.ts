import { useMemo, type Ref } from 'react'
import { attachLiveNames, type LiveElement } from '@umber-style/core/internal'

/**
 * The ref of an element that reads the live values of `names`: it attaches the element to them when React
 * gives it, and detaches it when React takes it away. The `ref` the user gave the component (`user`, an
 * object or a function, whose own cleanup is kept) gets the element as it would without this.
 */
export function createLiveRef(names: readonly string[], user: Ref<unknown> | undefined) {
  return (element: unknown): (() => void) => {
    const detach = attachLiveNames(names, element as LiveElement)
    const release = typeof user === 'function' ? user(element) : undefined
    if (typeof user === 'object' && user !== null) user.current = element
    return () => {
      detach()
      if (typeof user === 'object' && user !== null) user.current = null
      else if (typeof release === 'function') release()
      else if (typeof user === 'function') user(null)
    }
  }
}

/**
 * The ref of one render of a styled component: `user` itself when the element reads no live value, else
 * a `createLiveRef` that stays the same function while the names and `user` stay the same, so that React
 * does not detach and attach the element (nor call the user's ref again) on a render that changed neither.
 * Called in every render, whatever the names are, so the order of the hooks never changes.
 */
export function useLiveRef(names: readonly string[], user: Ref<unknown> | undefined) {
  const key = names.join(' ')
  return useMemo(() => (key === '' ? user : createLiveRef(key.split(' '), user)), [key, user])
}
