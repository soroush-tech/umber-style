import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { collectComputedStyles, expectSameStyles } from '../helpers/computedStyles'
import { createPageTestId, navigateInBrowser, waitForHydrated } from '../helpers/navigation'
import { expect, test } from '../helpers/test'

// The Nuxt fixture: the CSS of each page in its head after the CSS files of the build, the set-up file
// before any component, the theme script, theme cookies and `umber()`, on a production build.
// The app connects the Vue binding with the module `@umber-style/nuxt` (`fixtures/nuxt-app`). It is built
// twice: the second build has `compile` and `themeScript` off.

const fixtureDir = fileURLToPath(new URL('../../fixtures/nuxt-app', import.meta.url))
/** The port of the build without `compile` and without the theme script. */
const PLAIN_PORT = 4121
const COOKIE = 'umber.umber-theme'

const LIGHT = { primary: 'rgb(138, 75, 42)', accent: 'rgb(179, 38, 30)' }
const DARK = { primary: 'rgb(224, 160, 122)', accent: 'rgb(255, 138, 128)' }

const styleOf = (page: Page, testId: string, property: string) =>
  page
    .getByTestId(testId)
    .evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property)

const themeOfPage = (page: Page) =>
  page.evaluate(() => document.documentElement.getAttribute('data-theme'))

async function load(page: Page, path: string, name: string): Promise<void> {
  await page.goto(path)
  await page.getByTestId(createPageTestId(name)).waitFor()
  await waitForHydrated(page)
}

/** The styles of the elements of the home page that a rule of the engine gives. */
async function expectStyledHome(page: Page, colors = LIGHT): Promise<void> {
  expect(await styleOf(page, 'title', 'color')).toBe(colors.primary)
  expect(await styleOf(page, 'card', 'padding-left')).toBe('4px')
  expect(await styleOf(page, 'wide-card', 'padding-left')).toBe('24px')
  expect(await styleOf(page, 'accent', 'color')).toBe(colors.accent)
  expect(await styleOf(page, 'local', 'letter-spacing')).toBe('2px')
  expect(await styleOf(page, 'teleported', 'border-top-style')).toBe('dashed')
}

/** A context with JavaScript off, and the pages of this fixture. */
async function withoutScript(
  browser: Browser,
  port: number,
  run: (page: Page) => Promise<void>,
  cookie?: string
): Promise<void> {
  const baseURL = `http://localhost:${port}`
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL })
  if (cookie) await context.addCookies([{ name: COOKIE, value: cookie, url: baseURL }])
  await run(await context.newPage())
  await context.close()
}

test('the first HTML has the styles and the theme with JavaScript off', async ({
  browser,
  fixture,
}) => {
  await withoutScript(browser, fixture.port, async (page) => {
    await page.goto('/')
    expect(await themeOfPage(page)).toBe('light')
    await expectStyledHome(page)
    // The style element stands after every CSS file of the build.
    const order = await page.evaluate(() =>
      [...document.querySelectorAll('link[rel="stylesheet"], style[data-style="umber"]')].map(
        (element) => element.tagName
      )
    )
    expect(order.length).toBeGreaterThan(1)
    expect(order.indexOf('STYLE')).toBe(order.length - 1)
    // `leaveOut`: a base of the CSS file of the entry is not sent again.
    const css = await page.locator('style[data-style="umber"]').textContent()
    expect(css).not.toContain('.umber-title-root')
    expect(css).toContain('.umber-local-root')
  })
})

test('a stored choice and a cookie with JavaScript off and on', async ({
  browser,
  context,
  page,
  fixture,
}) => {
  await withoutScript(
    browser,
    fixture.port,
    async (plain) => {
      await plain.goto('/')
      expect(await themeOfPage(plain)).toBe('dark')
      await expectStyledHome(plain, DARK)
    },
    'dark'
  )

  await load(page, '/', 'home')
  await page.getByTestId('theme-switch').click()
  await expect.poll(() => themeOfPage(page)).toBe('dark')
  await expect
    .poll(async () => (await context.cookies()).map(({ name, value }) => `${name}=${value}`))
    .toContain(`${COOKIE}=dark`)

  const sent = await (await page.reload())!.text()
  expect(/<html[^>]*>/.exec(sent)?.[0]).toContain('data-theme="dark"')
  await waitForHydrated(page)
  await expect(page.getByTestId('theme-switch')).toHaveText('dark')
  await expectStyledHome(page, DARK)
})

test('a stored choice is on the page before the scripts of the bundle, over the default of the server', async ({
  browser,
  fixture,
}) => {
  // A context of its own: the refused scripts are console errors.
  const context = await browser.newContext({ baseURL: `http://localhost:${fixture.port}` })
  const page = await context.newPage()
  await page.addInitScript(() => localStorage.setItem('umber-theme', 'dark'))
  await page.route('**/_nuxt/*.js', (route) => route.abort())
  await page.goto('/')
  expect(await themeOfPage(page)).toBe('dark')
  expect(await styleOf(page, 'title', 'color')).toBe(DARK.primary)
  await context.close()
})

test('the page hydrates with no console message and keeps its styles', async ({
  browser,
  page,
  fixture,
}) => {
  const messages: string[] = []
  page.on('console', (message) => messages.push(`${message.type()}: ${message.text()}`))
  const before: Awaited<ReturnType<typeof collectComputedStyles>>[] = []
  await withoutScript(browser, fixture.port, async (plain) => {
    await plain.goto('/')
    before.push(await collectComputedStyles(plain))
  })
  await load(page, '/', 'home')
  await page.getByTestId('late').scrollIntoViewIfNeeded()
  // The component that hydrates when it is visible: a click counts once it has.
  await expect(async () => {
    await page.getByTestId('late').click()
    await expect(page.getByTestId('late')).not.toHaveAttribute('data-count', '0', { timeout: 200 })
  }).toPass()
  expect(await styleOf(page, 'late', 'outline-style')).toBe('solid')
  await expectStyledHome(page)
  await page.mouse.move(1, 700)
  // The button of the theme names the choice once it has mounted.
  const hydrated = await collectComputedStyles(page)
  delete hydrated['theme-switch']?.width
  delete before[0]['theme-switch']?.width
  expectSameStyles(hydrated, before[0], 'hydrated and without script')
  expect(messages).toEqual([])
})

test('the base of a chunk that arrives late does not win over a class made from a prop', async ({
  page,
}) => {
  await load(page, '/', 'home')
  await page.getByTestId('more').click()
  await expect(page.getByTestId('more-note')).toBeVisible()
  await expect.poll(() => styleOf(page, 'more-note', 'color')).toBe(LIGHT.primary)
  expect(await styleOf(page, 'more-note', 'padding-left')).toBe('24px')
})

test('the styles of each page stay after a navigation in the browser', async ({ page }) => {
  await load(page, '/about', 'about')
  const about = await collectComputedStyles(page)
  await load(page, '/', 'home')
  const home = await collectComputedStyles(page)

  await navigateInBrowser(page, 'about')
  expectSameStyles(await collectComputedStyles(page), about, 'about reached from home')
  await navigateInBrowser(page, 'home')
  expectSameStyles(await collectComputedStyles(page), home, 'home reached again')
})

test('two requests in parallel do not mix', async ({ request }) => {
  const read = async (path: string, theme: string) =>
    (await request.get(path, { headers: { cookie: `${COOKIE}=${theme}` } })).text()
  const pages = await Promise.all(
    Array.from({ length: 20 }, (_, index) =>
      index % 2 === 0 ? read('/', 'dark') : read('/about', 'light')
    )
  )
  pages.forEach((html, index) => {
    const isHome = index % 2 === 0
    expect(/<html[^>]*>/.exec(html)?.[0]).toContain(`data-theme="${isHome ? 'dark' : 'light'}"`)
    const css = /<style data-style="umber"[^>]*>([^]*?)<\/style>/.exec(html)?.[1] ?? ''
    expect(css.includes('.umber-aside-root')).toBe(isHome)
    expect(css.includes('.umber-local-root')).toBe(isHome)
    // `useSwitchTheme()` on the server: the name of this request's cookie.
    expect(/data-testid="theme-switch"[^>]*>([^<]*)</.exec(html)?.[1]).toBe(
      isHome ? 'dark' : 'light'
    )
  })
})

test('the prerendered route: a file of the build, styled with JavaScript off, then hydrated with the stored choice', async ({
  browser,
  page,
  fixture,
}) => {
  expect(existsSync(join(fixtureDir, '.output/public/static/index.html'))).toBe(true)
  await withoutScript(
    browser,
    fixture.port,
    async (plain) => {
      await plain.goto('/static')
      // The build had no request: the cookie does not reach a file.
      expect(await themeOfPage(plain)).toBe('light')
      expect(await styleOf(plain, 'title', 'color')).toBe(LIGHT.primary)
      expect(await styleOf(plain, 'wide-card', 'padding-left')).toBe('24px')
      expect(await styleOf(plain, 'accent', 'color')).toBe(LIGHT.accent)
    },
    'dark'
  )

  // The browser has the cookie too: the file was rendered with no choice, and hydrates with none.
  await page
    .context()
    .addCookies([{ name: COOKIE, value: 'dark', url: `http://localhost:${fixture.port}` }])
  await page.addInitScript(() => localStorage.setItem('umber-theme', 'dark'))
  await load(page, '/static', 'static')
  await expect(page.getByTestId('theme-switch')).toHaveText('dark')
  expect(await styleOf(page, 'title', 'color')).toBe(DARK.primary)
  expect(await styleOf(page, 'wide-card', 'padding-left')).toBe('24px')
})

test('under a style-src policy every style element of the first HTML has the nonce of the request', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const seen: string[] = []
    ;(window as unknown as { __violations: string[] }).__violations = seen
    document.addEventListener('securitypolicyviolation', (event) => {
      seen.push(`${event.violatedDirective}: ${event.blockedURI || event.sample}`)
    })
  })
  const readNonces = () =>
    page.evaluate(() => [...document.querySelectorAll('style')].map((element) => element.nonce))
  const response = await page.goto('/?csp')
  const nonce = /'nonce-([^']+)'/.exec(response!.headers()['content-security-policy'])![1]
  await waitForHydrated(page)
  await expectStyledHome(page)
  await navigateInBrowser(page, 'about')
  expect(await styleOf(page, 'wide-card', 'padding-left')).toBe('24px')
  const nonces = await readNonces()
  expect(nonces.length).toBeGreaterThan(0)
  expect(nonces).toEqual(nonces.map(() => nonce))
  expect(
    await page.evaluate(() => (window as unknown as { __violations: string[] }).__violations)
  ).toEqual([])
})

test('a server island is styled in the first HTML', async ({ browser, fixture }) => {
  await withoutScript(browser, fixture.port, async (page) => {
    await page.goto('/island')
    expect(await styleOf(page, 'island', 'border-left-width')).toBe('6px')
    expect(await styleOf(page, 'island', 'padding-left')).toBe('24px')
  })
})

test('a server island reached by a navigation in the browser is styled', async ({ page }) => {
  await load(page, '/', 'home')
  await navigateInBrowser(page, 'island')
  await expect(page.getByTestId('island')).toBeVisible()
  await expect.poll(() => styleOf(page, 'island', 'border-left-width')).toBe('6px')
  expect(await styleOf(page, 'island', 'padding-left')).toBe('24px')
})

test('a server island hydrates, and follows the chosen theme after a navigation', async ({
  page,
}) => {
  await load(page, '/island', 'island')
  await load(page, '/', 'home')
  await page.getByTestId('theme-switch').click()
  await navigateInBrowser(page, 'island')
  await expect.poll(() => styleOf(page, 'island', 'border-left-color')).toBe(DARK.accent)
  expect(await styleOf(page, 'island', 'padding-left')).toBe('24px')
  // Left and reached again: the style element of the island went with it, and comes back.
  await navigateInBrowser(page, 'home')
  await navigateInBrowser(page, 'island')
  await expect.poll(() => styleOf(page, 'island', 'padding-left')).toBe('24px')
})

test('under the policy a server island has its styles too', async ({ page }) => {
  await page.goto('/island?csp')
  await waitForHydrated(page)
  expect(await styleOf(page, 'island', 'padding-left')).toBe('24px')
  await load(page, '/?csp', 'home')
  await navigateInBrowser(page, 'island')
  await expect.poll(() => styleOf(page, 'island', 'padding-left')).toBe('24px')
})

test('a page that asks for streaming is not streamed, and is styled in its first HTML', async ({
  browser,
  request,
  fixture,
}) => {
  const response = await request.get('/streamed')
  // A streamed page is sent in chunks, with no length.
  expect(response.headers()['content-length']).toBeDefined()
  expect(response.headers()['transfer-encoding']).toBeUndefined()
  await withoutScript(browser, fixture.port, async (page) => {
    await page.goto('/streamed')
    expect(await styleOf(page, 'title', 'color')).toBe(LIGHT.primary)
    expect(await styleOf(page, 'wide-card', 'padding-left')).toBe('24px')
  })
})

test('CSS that holds the end tag of a style element stays in the style element', async ({
  page,
}) => {
  await load(page, '/escape', 'escape')
  const content = await page
    .getByTestId('title')
    .evaluate((element) => getComputedStyle(element, '::after').content)
  expect(content).toContain('</style><script>')
  expect(await page.evaluate(() => '__escaped' in window)).toBe(false)
})

test('without compile and the theme script, the page is styled by its style element alone', async ({
  browser,
}) => {
  await withoutScript(
    browser,
    PLAIN_PORT,
    async (page) => {
      const response = await page.goto('/')
      const sent = await response!.text()
      // Neither the script nor the attribute of <html>: the app has the module write neither.
      expect(await themeOfPage(page)).toBeNull()
      expect(sent).not.toContain('localStorage')
      await expectStyledHome(page)
      // Nothing is left out: no CSS file holds a base.
      const css = await page.locator('style[data-style="umber"]').textContent()
      expect(css).toContain('.umber-title-root')
      // The cookie still reaches the providers.
      await expect(page.getByTestId('theme-switch')).toHaveText('dark')
      await page.goto('/island')
      expect(await styleOf(page, 'island', 'padding-left')).toBe('24px')
      await page.goto('/streamed')
      expect(await styleOf(page, 'wide-card', 'padding-left')).toBe('24px')
    },
    'dark'
  )
})

test('without compile and the theme script, the page hydrates and switches its theme', async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: `http://localhost:${PLAIN_PORT}` })
  const page = await context.newPage()
  const messages: string[] = []
  page.on('console', (message) => messages.push(`${message.type()}: ${message.text()}`))
  await load(page, '/', 'home')
  await expectStyledHome(page)
  await page.getByTestId('theme-switch').click()
  await expect.poll(() => styleOf(page, 'title', 'color')).toBe(DARK.primary)
  expect(messages).toEqual([])
  await context.close()
})
