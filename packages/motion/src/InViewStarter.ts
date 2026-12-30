'use client'

import { startInView } from './inView'

/**
 * What a server build of a framework binding renders beside an element with an enter animation: a
 * component of a `'use client'` module, so that rendering it makes the browser load this code and start
 * the observer. It renders nothing, and imports no framework.
 */
export function InViewStarter(): null {
  startInView()
  return null
}
