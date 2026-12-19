import { useLayoutEffect, useMemo, useState, type Ref } from 'react'
import { attachLiveNames, rootLiveNames, type LiveElement } from '@umber-style/core/internal'

/** Whether the ref of the names has been dealt with: an element attached to them, or the names rooted. */
interface Reached {
  done: boolean
}

/**
 * Whether `value`, what React gave a ref, is a DOM element that carries one of `tokens`, the classes of the
 * component that read the names: only then does the variable written on it reach what reads it. A component
 * instance, an element of another component, or one without the class is not.
 */
function carriesClass(value: unknown, tokens: readonly string[]): value is LiveElement {
  const element = value as Element | null
  return (
    element?.nodeType === 1 &&
    typeof (element as HTMLElement).style?.setProperty === 'function' &&
    tokens.some((token) => element.classList.contains(token))
  )
}

/**
 * The ref of an element that reads the live values of `names`: it attaches the element to them when React
 * gives it, and detaches it when React takes it away. The `ref` the user gave the component (`user`, an
 * object or a function, whose own cleanup is kept) gets the element as it would without this. With
 * `tokens` (a component that renders a component, which may give the ref to anything) the element is
 * attached only if it carries one of them; otherwise the names are rooted. `reached` tells `useLiveRef`
 * that the ref came.
 */
export function createLiveRef(
  names: readonly string[],
  user: Ref<unknown> | undefined,
  reached: Reached,
  tokens?: readonly string[]
) {
  return (element: unknown): (() => void) => {
    reached.done = true
    let detach = () => {}
    if (tokens === undefined || carriesClass(element, tokens)) {
      detach = attachLiveNames(names, element as LiveElement)
    } else {
      rootLiveNames(names)
    }
    const release = typeof user === 'function' ? user(element) : undefined
    if (typeof user === 'object' && user !== null) user.current = element
    return () => {
      reached.done = false
      detach()
      if (typeof user === 'object' && user !== null) user.current = null
      else if (typeof release === 'function') release()
      else if (typeof user === 'function') user(null)
    }
  }
}

/**
 * The ref of one render of a styled component: `user` itself when the element reads no live value, else
 * a `createLiveRef` that stays the same function while the names, the `tokens` and `user` stay the same, so that React
 * does not detach and attach the element (nor call the user's ref again) on a render that changed neither.
 * `tokens` is empty for a tag, and the classes of the component for a component it renders. A component
 * that never hands the ref on gets none: after the commit the names are rooted (a layout effect, which
 * runs after the refs of the elements below it).
 * Called in every render, whatever the names are, so the order of the hooks never changes.
 */
export function useLiveRef(
  names: readonly string[],
  user: Ref<unknown> | undefined,
  tokens: readonly string[]
) {
  const [reached] = useState<Reached>(() => ({ done: false }))
  const key = names.join(' ')
  const own = tokens.join(' ')
  useLayoutEffect(() => {
    if (key !== '' && !reached.done) rootLiveNames(key.split(' '))
  })
  return useMemo(() => {
    if (key === '') return user
    const ownTokens = own === '' ? undefined : own.split(' ')
    return createLiveRef(key.split(' '), user, reached, ownTokens)
  }, [key, own, user, reached])
}
