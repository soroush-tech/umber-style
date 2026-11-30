import {
  NEXT_CONFIG_ROUTES,
  runConfigScenario,
  VIKE_CONFIG_ROUTE,
  type ConfigRoute,
} from '../helpers/config'
import { test } from '../helpers/dev'

// The default style configured once at the top of an app, on the development servers of the App Router
// fixture `next-config` and of the Vike fixture (see helpers/config.ts). The production tier runs the same
// pages in tests/next-config.spec.ts and tests/vike-ssg.config.spec.ts. No other fixture has the routes.
const ROUTES: Record<string, readonly ConfigRoute[]> = {
  'next-config': NEXT_CONFIG_ROUTES,
  'vike-ssg': [VIKE_CONFIG_ROUTE],
}

for (const [name, routes] of Object.entries(ROUTES)) {
  for (const route of routes) {
    test(`configure at the top: ${route.title} (${name} ${route.path})`, async ({
      page,
      request,
      fixture,
    }, info) => {
      info.skip(fixture.name !== name, `the route is in the ${name} fixture`)
      await runConfigScenario(page, { request, port: fixture.devPort as number }, route)
    })
  }
}
