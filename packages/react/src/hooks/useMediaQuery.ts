'use client'

// A namespace import: the server build exports this module as a client reference, and a server that loads
// that build with no bundler still loads it, with the server build of React, which has no
// `useSyncExternalStore`. So nothing here names a hook until it is called.
import * as React from 'react'

/** The options of `useMediaQuery`. */
export interface MediaQueryOptions {
  /** The answer on the server and in the first render of a hydration, where there is no window. Default false. */
  defaultMatches?: boolean
}

/**
 * Whether the media query `query` (as `matchMedia` takes it: `(min-width: 600px)`) matches, for what a
 * style cannot do: render one structure or another. The component renders again when the answer
 * changes. On the server, and in the first render of a hydration, it is `defaultMatches` (false unless
 * given), so that the HTML of the server and the hydration agree; the browser's answer follows at once.
 * It uses a hook, so the server-components build exports it as a client reference: a server component
 * can render a client component that calls it, and cannot call it.
 */
export function useMediaQuery(query: string, options: MediaQueryOptions = {}): boolean {
  const { defaultMatches = false } = options
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query]
  )
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => defaultMatches
  )
}
