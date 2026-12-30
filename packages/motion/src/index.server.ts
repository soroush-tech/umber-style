// The root entry under the `react-server` condition: the server components of a bundler. It is the whole
// of `index.ts`, and it gives the handler of an enter value the component that starts the observer in the
// browser, where a server component runs no code (#394). No other build has the component in its graph:
// its 'use client' would be noise there.
import { setServerStarter } from './inView'
import { InViewStarter } from './InViewStarter'

setServerStarter(InViewStarter)

export * from './index'
