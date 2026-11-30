import { readFixtureDir, runConfigScenario, VIKE_CONFIG_ROUTE } from '../helpers/config'
import { test } from '../helpers/test'

// The default style configured by `+onCreateGlobalContext.ts` of the Vike fixture, on the production build,
// where the page is prerendered (see helpers/config.ts). The development tier runs the page on Vike's
// development server in dev-tests/config.spec.ts.
test('configure at the top: a page that Vike prerenders', async ({ page, request, fixture }) => {
  await runConfigScenario(
    page,
    { request, port: fixture.port, fixtureDir: readFixtureDir(fixture.name) },
    VIKE_CONFIG_ROUTE
  )
})
