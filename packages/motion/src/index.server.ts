// The root entry under the `react-server` condition: the server components of a bundler. It is the whole
// of `index.ts`, with an `on` that gives the handler of an enter value the component that starts the
// observer in the browser, where a server component runs no code (#394). No other build has the component
// in its graph: its 'use client' would be noise there.
import { setServerStarter } from './inView'
import { InViewStarter } from './InViewStarter'
import { on as onTrigger } from './trigger'

export * from './index'

/**
 * `on` of the root entry. The starter is given in the call and not when the module loads: a bundler skips
 * a module it needs no name of, also this one when a package with no side effects re-exports it.
 */
export const on: typeof onTrigger = ((...args: Parameters<typeof onTrigger>) => {
  setServerStarter(InViewStarter)
  return onTrigger(...args)
}) as typeof onTrigger
