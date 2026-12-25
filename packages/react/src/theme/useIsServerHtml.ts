'use client'

// A namespace import, as `ProviderScope` has: the server build of React has no hooks, and a server that
// loads this module with it must still load.
import * as React from 'react'

// The answer never changes for a component: there is nothing to subscribe to.
const subscribe = () => () => undefined

/**
 * Whether the markup of this component is, or was, in the HTML a server sent: true in a server render and
 * in the hydration of one, false for a component that the browser rendered first. A component keeps the
 * answer of its first render.
 */
export function useIsServerHtml(): boolean {
  const isServerHtml = React.useRef(false)
  // React asks the second function on a server and in a hydration only. The first then gives what that one
  // noted, so React finds nothing changed after a hydration and renders the component no second time.
  return React.useSyncExternalStore(
    subscribe,
    () => isServerHtml.current,
    () => (isServerHtml.current = true)
  )
}
