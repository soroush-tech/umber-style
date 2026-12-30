import { test } from '../helpers/dev'
import { NO_NATIVE_TRIGGER } from '../helpers/enter'
import { SERVER_ENTER_SCENARIOS } from '../helpers/serverEnter'

// The same as `tests/next-app.enter.spec.ts` on the development server, where React runs effects and
// renders twice. Only the App Router fixture has these routes.
test.use({ launchOptions: NO_NATIVE_TRIGGER })

for (const scenario of SERVER_ENTER_SCENARIOS) {
  test(`enter: ${scenario.title}`, async ({ page, fixture }, info) => {
    info.skip(fixture.name !== 'next-app', 'the enter routes are in the App Router fixture')
    await scenario.run(page, `http://localhost:${fixture.devPort}`)
  })
}
