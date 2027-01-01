import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readFixtureDir } from '../helpers/config'
import { expect, test } from '../helpers/test'
import { defineNextThemeCookieTests } from '../helpers/nextThemeCookie'
import { defineThemeCookieTests } from '../helpers/themeCookie'

// Theme choices in a cookie (#330) on an App Router fixture, whose layout of `/themes-cookie` reads them
// with `@umber-style/next/cookie`: see helpers/themeCookie.ts and helpers/nextThemeCookie.ts.
defineThemeCookieTests()
defineNextThemeCookieTests()

// Where the providers get no choices (#436, docs/nextjs.md, Limits): the first HTML has their defaults, and
// the stored choices show once they have mounted, with no hydration warning.
for (const [route, reason] of [
  ['/themes-cookie-above', 'a StyleRegistry above the layout that reads the cookies'],
  ['/themes-cookie-bare', 'no StyleRegistry'],
] as const) {
  test(`theme cookie: with ${reason}, the providers hydrate with their defaults and then show the choice`, async ({
    context,
    page,
    fixture,
  }) => {
    const url = `http://localhost:${fixture.port}`
    await context.addCookies([{ name: 'umber.umber-theme', value: 'contrast', url }])
    await page.addInitScript(() => localStorage.setItem('umber-theme', 'contrast'))
    const html = await (await page.goto(route))!.text()
    expect(html).not.toMatch(/aria-pressed="true"[^>]*data-testid="page-contrast"/)
    await expect(page.getByTestId('page-contrast')).toHaveAttribute('aria-pressed', 'true')
  })
}

// `/themes` renders `ThemeScript` in a layout that reads no cookie (#438).
test('theme cookie: a static route that reads no cookies stays static, with the script it had', async ({
  request,
  fixture,
}) => {
  // After a request that read them, so that the server has run that code.
  await request.get('/themes-cookie', { headers: { cookie: 'umber.umber-theme=contrast' } })
  const manifest = readFileSync(
    join(readFixtureDir(fixture.name), '.next/prerender-manifest.json'),
    'utf8'
  )
  expect(Object.keys(JSON.parse(manifest).routes)).toContain('/themes')
  const response = await request.get('/themes', {
    headers: { cookie: 'umber.umber-theme=contrast' },
  })
  const html = await response.text()
  expect(html).toContain('"key":"umber-theme"')
  expect(html).not.toContain('removeAttribute')
})
