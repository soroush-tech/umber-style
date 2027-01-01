import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserContext, Page } from '@playwright/test'
import { readFixtureDir } from './config'
import { expect, test } from './test'

// What the App Router adds to theme cookies (#330), at `/themes-cookie` of a Next.js fixture and its second
// route: the layout that reads the cookies is not rendered again on a client-side navigation, a refresh
// writes the attribute of <html> from the cookie, and each request reads its own.

const ROUTE = '/themes-cookie'
const OTHER = '/themes-cookie/other'
/**
 * A text of the implementation of `cookies` of `next/headers` alone, one of its errors. The backticks are
 * escaped or not, as the minifier writes them.
 */
const NEXT_COOKIES_ERROR = /used .{0,2}cookies\(\).{0,2} inside .{0,2}after\(\)/
const PAGE_KEY = 'umber.umber-theme'
const PANEL_KEY = 'umber.umber-theme%3Apanel'

// Under partial prerendering the page that a navigation leaves stays in the document, hidden.
const shown = (page: Page, testId: string) => page.getByTestId(testId).filter({ visible: true })

/** What the page shows of the two switches: the attributes and the surfaces. */
async function readShown(page: Page) {
  return {
    page: await page.evaluate(() => document.documentElement.getAttribute('data-theme')),
    panel: await shown(page, 'case-4').evaluate((element) =>
      element.closest('[data-theme]')?.getAttribute('data-theme')
    ),
    body: await shown(page, 'body').evaluate(
      (element) => getComputedStyle(element).backgroundColor
    ),
    panelSurface: await shown(page, 'case-4').evaluate(
      (element) => getComputedStyle(element).backgroundColor
    ),
  }
}

async function open(page: Page, route: string): Promise<void> {
  await page.goto(route)
  await expect(shown(page, 'computed-1')).not.toHaveText('')
}

/** Switches the page to `contrast` and the panel to `light`, and waits until the cookies hold them. */
async function choose(page: Page, context: BrowserContext): Promise<void> {
  await shown(page, 'page-contrast').click()
  await shown(page, 'panel (from inside)-light').click()
  await expect
    .poll(async () => (await context.cookies()).map(({ name, value }) => `${name}=${value}`).sort())
    .toEqual([`${PAGE_KEY}=contrast`, `${PANEL_KEY}=light`].sort())
}

const CHOSEN = 'umber-theme%3Apanel=light umber-theme=contrast'

/** Registers the tests of theme cookies that are Next.js's own, for the fixture that serves the pages. */
export function defineNextThemeCookieTests(): void {
  test('theme cookie: a client navigation and a refresh after a switch keep the shown theme', async ({
    context,
    page,
  }) => {
    await open(page, ROUTE)
    await expect(page.getByTestId('cookie-read')).toHaveText('')
    await choose(page, context)
    const chosen = await readShown(page)
    expect(chosen.page).toBe('contrast')
    expect(chosen.panel).toBe('light')

    // The mark is gone after a document load.
    await page.evaluate(() => Object.assign(window, { __sameDocument: true }))
    await shown(page, 'cookie-navigate').click()
    await page.waitForURL(`**${OTHER}`)
    // The second route is shown: its link leads back. Its `choices` can be older than the screen, as a
    // prefetch of the route before the switch holds what the cookies held then: the shown theme is kept.
    await expect(shown(page, 'cookie-navigate')).toHaveText(ROUTE)
    expect(await page.evaluate(() => '__sameDocument' in window)).toBe(true)
    expect(await readShown(page)).toEqual(chosen)

    // The layout and the page are rendered again, from the cookies.
    const answered = page.waitForResponse((response) => response.url().includes(OTHER))
    await shown(page, 'cookie-refresh').click()
    await (await answered).finished()
    await expect(shown(page, 'cookie-read')).toHaveText(CHOSEN)
    expect(await readShown(page)).toEqual(chosen)

    // Back to the system default: the refresh removes the attribute that the first switch left.
    await shown(page, 'page-system').click()
    await expect.poll(async () => (await readShown(page)).page).toBeNull()
    await shown(page, 'cookie-refresh').click()
    await expect(shown(page, 'cookie-read')).toHaveText('umber-theme%3Apanel=light')
    expect((await readShown(page)).page).toBeNull()
    expect(await page.evaluate(() => '__sameDocument' in window)).toBe(true)
  })

  test('theme cookie: requests in parallel each get the theme of their own cookie', async ({
    request,
  }) => {
    const names = Array.from({ length: 30 }, (_, index) => ['contrast', 'light', 'dark'][index % 3])
    const sent = await Promise.all(
      names.map(async (name) => {
        const response = await request.get(ROUTE, {
          headers: { cookie: `${PAGE_KEY}=${name}; ${PANEL_KEY}=light` },
        })
        return /<html[^>]*data-theme="([^"]*)"/.exec(await response.text())?.[1]
      })
    )
    expect(sent).toEqual(names)
  })

  test('theme cookie: a client component gets the build that throws, and no script of the browser holds the read of the server', async ({
    page,
    fixture,
  }) => {
    await open(page, ROUTE)
    await expect(shown(page, 'cookie-client')).toContainText('call it in a server component')

    // How many scripts under a folder of the build hold `text`.
    const holding = (folder: string, text: RegExp) => {
      const root = join(readFixtureDir(fixture.name), '.next', folder)
      return readdirSync(root, { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('.js'))
        .filter((file) => text.test(readFileSync(join(root, file), 'utf8'))).length
    }
    // The build that a client component gets is there, and `cookies` of `next/headers` is not: its error
    // names it, and the server's scripts hold that error.
    expect(holding('static', /call it in a server component/)).toBeGreaterThan(0)
    expect(holding('server', NEXT_COOKIES_ERROR)).toBeGreaterThan(0)
    expect(holding('static', NEXT_COOKIES_ERROR)).toBe(0)
  })

  test('theme cookie: a streamed response and another at the same time each have their own theme and names', async ({
    request,
  }) => {
    const read = async (route: string, name: string) => {
      const html = await (
        await request.get(route, { headers: { cookie: `${PAGE_KEY}=${name}` } })
      ).text()
      const pressed = new RegExp('aria-pressed="true" data-testid="page-([a-z]+)"').exec(html)?.[1]
      return [/<html[^>]*data-theme="([^"]*)"/.exec(html)?.[1], pressed]
    }
    const [streamed, other] = await Promise.all([
      read(`${ROUTE}/stream`, 'contrast'),
      read(ROUTE, 'light'),
    ])
    expect(streamed).toEqual(['contrast', 'contrast'])
    expect(other).toEqual(['light', 'light'])
  })
}
