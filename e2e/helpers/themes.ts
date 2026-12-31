import type { Browser, BrowserContext, Page } from '@playwright/test'
import { collectConsoleProblems, expect, test } from './test'

// The four cases of theme switching (#175) at `/themes` of a fixture, in Chromium: one
// switch for the page, a modal in opposite colours, a section with its own colours, and a panel with its
// own switch. The page has its own outermost provider with `themes` and `defaultTheme="system"`, and
// `<ThemeScript>` in the head. Every value is a CSS variable, so no element ever has a `style` attribute.

const ROUTE = '/themes'
const PAGE_KEY = 'umber-theme'
const PANEL_KEY = 'umber-theme:panel'

const styleAttributes = (page: Page) =>
  // Next.js adds a style attribute of its own to its route announcer; the engine and the page add none.
  page.evaluate(() => document.querySelectorAll('[style]:not(next-route-announcer)').length)

const backgroundOf = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((element) => getComputedStyle(element).backgroundColor)

const schemeOf = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((element) => getComputedStyle(element).colorScheme)

const pageAttribute = (page: Page) =>
  page.evaluate(() => document.documentElement.getAttribute('data-theme'))

/** The one element of the body with the attribute: the panel's own. */
const panelAttribute = (page: Page) =>
  page.evaluate(() => document.querySelector('body [data-theme]')?.getAttribute('data-theme'))

/** The page has hydrated when the boxes have read their computed style, which they do in an effect. */
async function waitForReadouts(page: Page): Promise<void> {
  await expect(page.getByTestId('computed-1')).not.toHaveText('')
  await expect(page.getByTestId('computed-4b')).not.toHaveText('')
}

async function openScripted(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await page.getByTestId('body').waitFor()
  await waitForReadouts(page)
}

async function choosePage(page: Page, name: string): Promise<void> {
  await page.getByTestId(`page-${name}`).click()
  await expect.poll(() => pageAttribute(page)).toBe(name)
}

async function choosePanel(page: Page, from: 'outside' | 'inside', name: string): Promise<void> {
  await page.getByTestId(`panel (from ${from})-${name}`).click()
  await expect.poll(() => panelAttribute(page)).toBe(name)
}

/** Stores a choice before any script of the page runs, as a previous visit would have. */
async function store(context: BrowserContext, values: Record<string, string>): Promise<void> {
  await context.addInitScript((entries) => {
    try {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
    } catch {
      // Storage can be blocked.
    }
  }, values)
}

/** The surfaces that a page with the given choices shows, from a page that has hydrated. */
async function surfaces(page: Page) {
  return {
    body: await backgroundOf(page, 'body'),
    case1: await backgroundOf(page, 'case-1'),
    case2: await backgroundOf(page, 'case-2'),
    case3: await backgroundOf(page, 'case-3'),
    case4: await backgroundOf(page, 'case-4'),
    case4b: await backgroundOf(page, 'case-4b'),
  }
}

async function openPlain(browser: Browser, port: number, colorScheme: 'light' | 'dark') {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    colorScheme,
    baseURL: `http://localhost:${port}`,
  })
  const page = await context.newPage()
  const watcher = collectConsoleProblems(page)
  await page.goto(ROUTE)
  await page.getByTestId('body').waitFor()
  return { page, watcher, close: () => context.close() }
}

/** Registers the tests of the page of the four cases, at `/themes`, for the fixture that serves it. */
export function defineThemesTests(): void {
  test('themes: the first HTML has the panel attribute and script, every block of the set, and no style attribute', async ({
    request,
  }) => {
    const html = await (await request.get(ROUTE)).text()
    expect(html).not.toMatch(/\sstyle=/)
    // The page's attribute is set by its script on the client: the server has none on <html>.
    expect(html).toMatch(/<html lang="en">/)
    expect(html).not.toMatch(/<html[^>]*data-theme/)
    // The panel has its default name, and its script is its first child.
    expect(html).toMatch(/<div[^>]*data-theme="dark"[^>]*><script>/)
    for (const name of ['light', 'dark', 'contrast']) {
      expect(html).toContain(`:root[data-theme="${name}"]`)
    }
    // 'system' shows the dark choice while there is no attribute.
    expect(html).toContain('@media (prefers-color-scheme: dark)')
    // The script of the page, in the head.
    expect(html).toMatch(/<head>[\s\S]*<script>[^<]*umber-theme[^<]*<\/script>[\s\S]*<\/head>/)
  })

  test('themes: a prerendered page with a theme cookie in the browser hydrates, then shows the stored choice', async ({
    context,
    page,
    fixture,
  }) => {
    const url = `http://localhost:${fixture.port}`
    await context.addCookies([{ name: 'umber.umber-theme', value: 'contrast', url }])
    await page.addInitScript(() => localStorage.setItem('umber-theme', 'contrast'))
    // The file was written with no request: the cookie is in neither.
    expect(await (await page.goto(ROUTE))!.text()).not.toContain('data-umber-choices')
    await expect(page.getByTestId('page-contrast')).toHaveAttribute('aria-pressed', 'true')
  })

  test('themes: with the scripts of the bundles blocked, the stored choices are applied by the inline scripts', async ({
    context,
    page,
    watcher,
  }) => {
    await store(context, { [PAGE_KEY]: 'contrast', [PANEL_KEY]: 'light' })
    // The reference: the same choices, with the bundles, hydrated.
    const reference = await context.newPage()
    await openScripted(reference)
    const expected = await surfaces(reference)
    const expectedScheme = await schemeOf(reference, 'case-1')
    await reference.close()

    // Only the inline scripts run: every request for a script of the page is refused.
    await page.route(/\.js(\?|$)/, (route) => route.abort())
    await page.goto(ROUTE)
    await page.getByTestId('body').waitFor()
    expect(await pageAttribute(page)).toBe('contrast')
    expect(await panelAttribute(page)).toBe('light')
    // Nothing has hydrated: the readouts are still empty.
    await expect(page.getByTestId('computed-1')).toHaveText('')
    expect(await surfaces(page)).toEqual(expected)
    expect(await schemeOf(page, 'case-1')).toBe(expectedScheme)
    expect(expected.case4).not.toBe(expected.case1)
    expect(await styleAttributes(page)).toBe(0)
    // The refused requests are logged by the browser: they are the point of this test.
    watcher.problems.length = 0
  })

  test('themes: switching the page changes the page and its followers, the modal shows the opposite, the panel stays', async ({
    page,
  }) => {
    await openScripted(page)
    const bySchemes: Record<string, Awaited<ReturnType<typeof surfaces>>> = {}
    const colorSchemes: Record<string, { case1: string; case2: string }> = {}
    for (const name of ['light', 'dark', 'contrast']) {
      await choosePage(page, name)
      await expect(page.getByTestId(`page-${name}`)).toHaveAttribute('aria-pressed', 'true')
      bySchemes[name] = await surfaces(page)
      colorSchemes[name] = {
        case1: await schemeOf(page, 'case-1'),
        case2: await schemeOf(page, 'case-2'),
      }
      expect(await styleAttributes(page)).toBe(0)
    }
    const { light, dark, contrast } = bySchemes
    // Case 1: the page and its box are three different looks.
    expect(new Set([light.body, dark.body, contrast.body]).size).toBe(3)
    expect(new Set([light.case1, dark.case1, contrast.case1]).size).toBe(3)
    expect(colorSchemes.light.case1).toBe('light')
    expect(colorSchemes.dark.case1).toBe('dark')
    expect(colorSchemes.contrast.case1).toBe('dark')
    // Case 2: the opposite look, and the opposite color-scheme.
    expect(light.case2).toBe(dark.case1)
    expect(dark.case2).toBe(light.case1)
    expect(contrast.case2).toBe(light.case1)
    expect(colorSchemes.light.case2).toBe('dark')
    expect(colorSchemes.dark.case2).toBe('light')
    expect(colorSchemes.contrast.case2).toBe('light')
    // Case 3: its own surface for each name.
    expect(new Set([light.case3, dark.case3, contrast.case3]).size).toBe(3)
    expect([light.case3, dark.case3, contrast.case3]).not.toContain(light.case1)
    // Case 4 and 4b: the panel and what is in it do not move with the page.
    expect(new Set([light.case4, dark.case4, contrast.case4]).size).toBe(1)
    expect(new Set([light.case4b, dark.case4b, contrast.case4b]).size).toBe(1)
    expect(await panelAttribute(page)).toBe('dark')
  })

  test('themes: the panel switches from outside and from inside, its follower follows it, the page stays', async ({
    page,
  }) => {
    await openScripted(page)
    await choosePage(page, 'light')
    const before = await surfaces(page)
    const pageName = await pageAttribute(page)

    await choosePanel(page, 'outside', 'light')
    const lightPanel = await surfaces(page)
    expect(lightPanel.case4).not.toBe(before.case4)
    expect(lightPanel.case4b).not.toBe(before.case4b)
    expect(lightPanel.body).toBe(before.body)
    expect(lightPanel.case1).toBe(before.case1)
    expect(await pageAttribute(page)).toBe(pageName)
    await expect(page.getByTestId('panel (from inside)-light')).toHaveAttribute(
      'aria-pressed',
      'true'
    )

    await choosePanel(page, 'inside', 'dark')
    const darkPanel = await surfaces(page)
    expect(darkPanel.case4).toBe(before.case4)
    expect(darkPanel.case4b).toBe(before.case4b)
    expect(darkPanel.body).toBe(before.body)
    await expect(page.getByTestId('panel (from outside)-dark')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(await pageAttribute(page)).toBe(pageName)
    expect(await styleAttributes(page)).toBe(0)
  })

  test('themes: the sun and the moon follow when(name), and the note follows whenScheme', async ({
    page,
  }) => {
    await openScripted(page)
    const heading = page.locator('h1')
    const note = heading.getByText('dark scheme')
    await choosePage(page, 'light')
    await expect(heading.getByText('(sun)')).toBeVisible()
    await expect(heading.getByText('(moon)')).toBeHidden()
    await expect(note).toBeHidden()
    await choosePage(page, 'dark')
    await expect(heading.getByText('(sun)')).toBeHidden()
    await expect(heading.getByText('(moon)')).toBeVisible()
    await expect(note).toBeVisible()
    // `contrast` has the dark colour scheme, and is neither the sun nor the moon.
    await choosePage(page, 'contrast')
    await expect(heading.getByText('(sun)')).toBeHidden()
    await expect(heading.getByText('(moon)')).toBeHidden()
    await expect(note).toBeVisible()
    // The sun and the moon in the panel follow the panel's switch, not the page's.
    const panel = page.getByTestId('case-4')
    await choosePanel(page, 'outside', 'dark')
    await expect(panel.getByText('(moon)')).toBeVisible()
    await expect(panel.getByText('(sun)')).toBeHidden()
    await choosePanel(page, 'outside', 'light')
    await expect(panel.getByText('(sun)')).toBeVisible()
    await expect(panel.getByText('(moon)')).toBeHidden()
  })

  test('themes: a reload keeps both choices and shifts nothing', async ({ page }) => {
    await page.addInitScript(() => {
      const state = { value: 0 }
      ;(window as unknown as { __layoutShift: typeof state }).__layoutShift = state
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as {
          value: number
          hadRecentInput: boolean
        }[]) {
          if (!entry.hadRecentInput) state.value += entry.value
        }
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await openScripted(page)
    await choosePage(page, 'contrast')
    await choosePanel(page, 'inside', 'light')
    const chosen = await surfaces(page)

    await page.reload()
    await page.getByTestId('body').waitFor()
    // The attributes are there at the first paint of the new document, before anything hydrates.
    expect(await pageAttribute(page)).toBe('contrast')
    expect(await panelAttribute(page)).toBe('light')
    await waitForReadouts(page)
    expect(await surfaces(page)).toEqual(chosen)
    await expect(page.getByTestId('page-contrast')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('panel (from outside)-light')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    // Two frames after the hydration, with the pending entries taken.
    const shift = await page.evaluate(
      () =>
        new Promise<number>((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              resolve(
                (window as unknown as { __layoutShift: { value: number } }).__layoutShift.value
              )
            )
          )
        )
    )
    expect(shift).toBe(0)
    expect(await styleAttributes(page)).toBe(0)
  })

  for (const scheme of ['dark', 'light'] as const) {
    test(`themes: with nothing stored and the ${scheme} scheme, 'system' shows the ${scheme} page`, async ({
      browser,
      fixture,
    }) => {
      const context = await browser.newContext({
        colorScheme: scheme,
        baseURL: `http://localhost:${fixture.port}`,
      })
      const page = await context.newPage()
      const watcher = collectConsoleProblems(page)
      await openScripted(page)
      // Nothing is chosen, so there is no attribute: the CSS follows the system.
      expect(await pageAttribute(page)).toBeNull()
      await expect(page.getByTestId('page-system')).toHaveAttribute('aria-pressed', 'true')
      expect(await schemeOf(page, 'case-1')).toBe(scheme)
      const shown = await backgroundOf(page, 'body')
      // The same page as the choice of the same name makes.
      await choosePage(page, scheme === 'dark' ? 'light' : 'dark')
      expect(await backgroundOf(page, 'body')).not.toBe(shown)
      await choosePage(page, scheme)
      expect(await backgroundOf(page, 'body')).toBe(shown)
      expect(watcher.problems).toEqual([])
      await context.close()
    })
  }

  test("themes: 'system' forgets the choice, and the page follows the scheme again, live", async ({
    page,
  }) => {
    const stored = () => page.evaluate((key) => localStorage.getItem(key), PAGE_KEY)
    await page.emulateMedia({ colorScheme: 'light' })
    await openScripted(page)
    const lightBody = await backgroundOf(page, 'body')
    await choosePage(page, 'dark')
    expect(await stored()).toBe('dark')
    await page.getByTestId('page-system').click()
    await expect.poll(() => pageAttribute(page)).toBeNull()
    await expect(page.getByTestId('page-system')).toHaveAttribute('aria-pressed', 'true')
    expect(await stored()).toBeNull()
    expect(await backgroundOf(page, 'body')).toBe(lightBody)

    await page.reload()
    await page.getByTestId('body').waitFor()
    await waitForReadouts(page)
    expect(await pageAttribute(page)).toBeNull()
    await page.emulateMedia({ colorScheme: 'dark' })
    await expect.poll(() => backgroundOf(page, 'body')).not.toBe(lightBody)
    expect(await pageAttribute(page)).toBeNull()
  })

  for (const scheme of ['dark', 'light'] as const) {
    test(`themes: with scripting off and the ${scheme} scheme, the page follows the system and the panel is dark`, async ({
      browser,
      fixture,
    }) => {
      // The reference: the page with script, with the choice of the same name.
      const referenceContext = await browser.newContext({
        colorScheme: scheme,
        baseURL: `http://localhost:${fixture.port}`,
      })
      const reference = await referenceContext.newPage()
      await openScripted(reference)
      const expected = await surfaces(reference)
      await referenceContext.close()

      const plain = await openPlain(browser, fixture.port, scheme)
      // The script did not run: no attribute on <html>, and the CSS decides, by the system's scheme.
      expect(await pageAttribute(plain.page)).toBeNull()
      expect(await panelAttribute(plain.page)).toBe('dark')
      const shown = await surfaces(plain.page)
      expect(shown.body).toBe(expected.body)
      expect(shown.case1).toBe(expected.case1)
      expect(shown.case2).toBe(expected.case2)
      expect(shown.case3).toBe(expected.case3)
      expect(await schemeOf(plain.page, 'case-1')).toBe(scheme)
      // The panel's default is dark, whatever the page shows.
      expect(shown.case4).toBe(expected.case4)
      expect(await styleAttributes(plain.page)).toBe(0)
      expect(plain.watcher.problems).toEqual([])
      await plain.close()
    })
  }
}
