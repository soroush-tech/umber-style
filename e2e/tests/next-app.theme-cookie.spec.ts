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
