import { waitForHydrated } from '../helpers/navigation'
import { expect, test } from '../helpers/dev'

// A setup module that runs again in the browser (a hot reload) calls `configure` with other options. Vite
// replaces `process.env.NODE_ENV` in the code of a dependency and defines no `process` in the browser, so
// the development build has to be recognised from the replaced text alone: the new options replace the
// first ones, with one warning. `src/reconfigure.ts` of the Vike fixture is what the reload would run.
test('configure again in the browser: the new options apply, with the development warning (vike-ssg)', async ({
  page,
  fixture,
}, info) => {
  info.skip(fixture.name !== 'vike-ssg', 'the module is in the vike-ssg fixture')
  const warnings: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'warning') warnings.push(message.text())
  })
  await page.goto('/config')
  await page.getByTestId('cfg-card').waitFor()
  await waitForHydrated(page)
  expect(warnings, 'no warning from the first configure').toEqual([])

  const module = '/src/reconfigure.ts'
  const prefix = await page.evaluate(async (path) => (await import(path)).reconfigure(), module)

  expect(prefix, 'the prefix of the options that replaced the first ones').toBe('cfg2')
  expect(warnings).toHaveLength(1)
  expect(warnings[0]).toContain('configure was called again with other options')
})
