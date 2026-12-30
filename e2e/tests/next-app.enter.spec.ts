import { NO_NATIVE_TRIGGER } from '../helpers/enter'
import { SERVER_ENTER_SCENARIOS } from '../helpers/serverEnter'
import { test } from '../helpers/test'

test.use({ launchOptions: NO_NATIVE_TRIGGER })

for (const scenario of SERVER_ENTER_SCENARIOS) {
  test(`enter: ${scenario.title}`, async ({ page, fixture }) => {
    await scenario.run(page, `http://localhost:${fixture.port}`)
  })
}
