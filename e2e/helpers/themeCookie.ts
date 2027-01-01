import type { BrowserContext, Page } from '@playwright/test'
import { collectConsoleProblems, expect, test } from './test'

// Theme choices in a cookie (#330) at `/themes-cookie` of a fixture that renders each request: a page switch
// with `defaultTheme="system"`, a panel with its own switch whose default is `dark`, `themeCookie()` in the
// set-up module, and `readThemeChoices` on the server.

const ROUTE = '/themes-cookie'
const PAGE_COOKIE = 'umber.umber-theme'
const PANEL_COOKIE = 'umber.umber-theme%3Apanel'

const pageAttribute = (page: Page) =>
  page.evaluate(() => document.documentElement.getAttribute('data-theme'))

const panelAttribute = (page: Page) =>
  page.evaluate(() => document.querySelector('body [data-theme]')?.getAttribute('data-theme'))

const backgroundOf = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((element) => getComputedStyle(element).backgroundColor)

/** The theme cookies of the context, by name. */
async function themeCookies(context: BrowserContext): Promise<Record<string, string>> {
  const cookies = await context.cookies()
  return Object.fromEntries(
    cookies.filter(({ name }) => name.startsWith('umber.')).map(({ name, value }) => [name, value])
  )
}

/** The cookies that an earlier visit would have left: the page `contrast`, the panel `light`. */
async function addChoices(context: BrowserContext, url: string): Promise<void> {
  await context.addCookies([
    { name: PAGE_COOKIE, value: 'contrast', url },
    { name: PANEL_COOKIE, value: 'light', url },
  ])
}

/** The `<html>` tag and the tag of the element of the panel, as the server sent them. */
const readTags = (html: string) => ({
  root: /<html[^>]*>/.exec(html)?.[0] ?? '',
  panel: /<div[^>]*data-theme="[^"]*"[^>]*>/.exec(html)?.[0] ?? '',
})

const readAttribute = (tag: string) => /data-theme="([^"]*)"/.exec(tag)?.[1]

/** The text of the theme script in the `<head>` of the HTML: the one that is given the storage key of the page. */
const readScript = (html: string) =>
  [...html.split('</head>')[0].matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
    .map(([, text]) => text)
    .find((text) => text.includes('"key":"umber-theme"'))

/** The test ids of the buttons of the switches that are pressed in the HTML, as `useSwitchTheme` gave them to the server. */
const readPressed = (html: string) =>
  [...html.matchAll(/<button[^>]*>/g)]
    .filter(([tag]) => tag.includes('aria-pressed="true"'))
    .map(([tag]) => /data-testid="([^"]*)"/.exec(tag)?.[1])
    .sort()

async function hydrated(page: Page): Promise<void> {
  await expect(page.getByTestId('computed-1')).not.toHaveText('')
}

/** Registers the tests of theme cookies for the fixture that serves the page. */
export function defineThemeCookieTests(): void {
  test('theme cookie: with no cookie and no script the first HTML has the defaults, and a cookie gives the chosen themes', async ({
    browser,
    fixture,
  }) => {
    const baseURL = `http://localhost:${fixture.port}`
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL })
    const page = await context.newPage()
    const watcher = collectConsoleProblems(page)

    const plain = readTags(await (await page.goto(ROUTE))!.text())
    expect(plain.root).not.toContain('data-theme')
    expect(plain.panel).toContain('data-theme="dark"')
    const defaults = {
      body: await backgroundOf(page, 'body'),
      panel: await backgroundOf(page, 'case-4'),
    }

    await addChoices(context, baseURL)
    const chosen = readTags(await (await page.goto(ROUTE))!.text())
    expect(chosen.root).toContain('data-theme="contrast"')
    expect(chosen.panel).toContain('data-theme="light"')
    expect(await pageAttribute(page)).toBe('contrast')
    expect(await panelAttribute(page)).toBe('light')
    expect(await backgroundOf(page, 'body')).not.toBe(defaults.body)
    expect(await backgroundOf(page, 'case-4')).not.toBe(defaults.panel)
    expect(watcher.problems).toEqual([])
    await context.close()
  })

  test('theme cookie: a switch writes the cookie, and the reload has the choice in its first HTML', async ({
    context,
    page,
  }) => {
    await page.goto(ROUTE)
    await hydrated(page)
    expect(await themeCookies(context)).toEqual({})

    await page.getByTestId('page-contrast').click()
    await page.getByTestId('panel (from inside)-light').click()
    await expect
      .poll(() => themeCookies(context))
      .toEqual({ [PAGE_COOKIE]: 'contrast', [PANEL_COOKIE]: 'light' })

    const reloaded = readTags(await (await page.reload())!.text())
    expect(reloaded.root).toContain('data-theme="contrast"')
    expect(reloaded.panel).toContain('data-theme="light"')
    await hydrated(page)
    expect(await pageAttribute(page)).toBe('contrast')
    expect(await panelAttribute(page)).toBe('light')
    await expect(page.getByTestId('page-contrast')).toHaveAttribute('aria-pressed', 'true')

    // Back to the system default: nothing is stored, so the cookie of the page goes.
    await page.getByTestId('page-system').click()
    await expect.poll(() => themeCookies(context)).toEqual({ [PANEL_COOKIE]: 'light' })
    const following = readTags(await (await page.reload())!.text())
    expect(following.root).not.toContain('data-theme')
    await hydrated(page)
  })

  test('theme cookie: a stale cookie, with nothing in localStorage, is corrected and expired', async ({
    context,
    page,
    fixture,
  }) => {
    await addChoices(context, `http://localhost:${fixture.port}`)
    const sent = readTags(await (await page.goto(ROUTE))!.text())
    expect(sent.root).toContain('data-theme="contrast"')
    await hydrated(page)
    expect(await pageAttribute(page)).toBeNull()
    expect(await panelAttribute(page)).toBe('dark')
    await expect(page.getByTestId('page-system')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('panel (from inside)-dark')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    await expect.poll(() => themeCookies(context)).toEqual({})
  })

  test('theme cookie: the server and the hydration have the names of useSwitchTheme', async ({
    context,
    page,
    fixture,
  }) => {
    await addChoices(context, `http://localhost:${fixture.port}`)
    // What an earlier visit stored: the hydration renders the choices of the server, then the store's.
    await page.addInitScript(() => {
      localStorage.setItem('umber-theme', 'contrast')
      localStorage.setItem('umber-theme:panel', 'light')
    })
    const sent = await (await page.goto(ROUTE))!.text()
    expect(readPressed(sent)).toEqual(['page-contrast', 'panel (from inside)-light'])
    await hydrated(page)
    await expect(page.getByTestId('page-contrast')).toHaveAttribute('aria-pressed', 'true')
  })

  test('theme cookie: requests at the same time each render their own names', async ({
    request,
  }) => {
    const names = Array.from({ length: 30 }, (_, index) => ['contrast', 'light', 'dark'][index % 3])
    const sent = await Promise.all(
      names.map(async (name) => {
        const response = await request.get(ROUTE, {
          headers: { cookie: `${PAGE_COOKIE}=${name}` },
        })
        const html = await response.text()
        return { html: readAttribute(readTags(html).root), pressed: readPressed(html) }
      })
    )
    // No request has a choice for the panel, so no server render has a name for it.
    expect(sent).toEqual(names.map((name) => ({ html: name, pressed: [`page-${name}`] })))
  })

  test('theme cookie: the theme script is the same with and without a cookie, and corrects', async ({
    request,
  }) => {
    const read = async (cookie: string) =>
      readScript(await (await request.get(ROUTE, { headers: { cookie } })).text())
    const plain = await read('')
    // Only the correcting script removes the attribute that a server wrote.
    expect(plain).toContain('removeAttribute')
    expect(await read(`${PAGE_COOKIE}=contrast; ${PANEL_COOKIE}=light`)).toBe(plain)
  })
}
