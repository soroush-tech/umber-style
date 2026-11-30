import { runConfigScenario } from '../helpers/config'
import { test } from '../helpers/test'

// The default style configured after the components that define styled components, on the production
// build of the App Router fixture (see helpers/config.ts). The development tier runs the same scenario in
// dev-tests/config.spec.ts.
test('the default style is configured after the components that define styled components', async ({
  page,
  request,
  fixture,
}) => {
  await runConfigScenario(page, { request, port: fixture.port })
})
