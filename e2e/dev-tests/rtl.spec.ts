import { RTL_ROUTES, runRtlScenario } from '../helpers/rtl'
import { test } from '../helpers/dev'

// Right to left on the development server of the App Router fixture `next-rtl` (see helpers/rtl.ts). The
// production tier runs the same pages in tests/next-rtl.spec.ts. No other fixture has the routes.
for (const route of RTL_ROUTES) {
  test(`right to left: ${route.title} (${route.path})`, async ({
    page,
    request,
    fixture,
  }, info) => {
    info.skip(fixture.name !== 'next-rtl', 'the route is in the next-rtl fixture')
    await runRtlScenario(page, { request, port: fixture.devPort as number }, route.path)
  })
}
