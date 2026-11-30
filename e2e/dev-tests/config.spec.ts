import { runConfigScenario } from '../helpers/config'
import { test } from '../helpers/dev'

// The default style configured after the components that define styled components, on the development
// server of the App Router fixture (see helpers/config.ts). Only the App Router fixture has the route.
test('the default style is configured after the components that define styled components', async ({
  page,
  request,
  fixture,
}, info) => {
  info.skip(fixture.name !== 'next-app', 'the route is in the App Router fixture')
  await runConfigScenario(page, { request, port: fixture.devPort as number })
})
