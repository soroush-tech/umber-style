import { NEXT_CONFIG_ROUTES, readFixtureDir, runConfigScenario } from '../helpers/config'
import { test } from '../helpers/test'

// The default style configured once at the top of an app, on the production build of the App Router
// fixture `next-config` (see helpers/config.ts): `instrumentation.ts` for the server, `instrumentation-client.ts`
// for the browser, and the root layouts, which configure while `next build` prerenders (the build never
// calls register()). Two layouts put the client component above and below the provider of the server
// build; each has a prerendered page and a dynamic one. The development tier runs the same pages in
// dev-tests/config.spec.ts.
for (const route of NEXT_CONFIG_ROUTES) {
  test(`configure at the top: ${route.title} (${route.path})`, async ({
    page,
    request,
    fixture,
  }) => {
    await runConfigScenario(
      page,
      { request, port: fixture.port, fixtureDir: readFixtureDir(fixture.name) },
      route
    )
  })
}
