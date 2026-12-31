import createCache from '@umber-style/cache'
import { themeCookie } from '@umber-style/next/cookie'
import { configure } from '@umber-style/react'

// The default style with a cache of its own (#376). The server components build and the client build
// each run this module, so each gets a cache of its own; `instrumentation.ts` calls it at server start,
// before anything of the app can read the default style.
// The plugin of theme cookies is here too, as the app has one `configure`: the client component of
// /themes-cookie imports this module, so its switches write cookies (#330).
export function setup() {
  configure({ cache: createCache({ key: 'ref' }), plugins: [themeCookie()] })
}

setup()
