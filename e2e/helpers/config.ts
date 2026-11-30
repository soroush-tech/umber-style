import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { waitForHydrated } from './navigation'

// The scenario of `app/(config)` in the App Router fixture: components that define styled components
// before the theme module configures the default style, a server provider whose theme has a marked part
// (`asIs()`), and a client component below it. Both tiers run it, from `tests/next-app.config.spec.ts`
// and `dev-tests/config.spec.ts`.

/** The test ids of the elements of the page that carry a class of the engine. */
const TEST_IDS = ['cfg-card', 'cfg-note', 'cfg-badge'] as const

/** What a scenario needs besides the page. */
export interface ConfigTools {
  /** Requests that do not go through a page: the HTML as the server sends it. */
  request: APIRequestContext
  /** The port of the server that the tier runs. */
  port: number
}

/** The `class` of the element of `html` with `testId`, as the server sent it. */
export function readSentClass(html: string, testId: string): string {
  const tag = new RegExp(`<[^>]*data-testid="${testId}"[^>]*>`).exec(html)?.[0] ?? ''
  const found = /class="([^"]*)"/.exec(tag)
  expect(found, `the element ${testId} in the first HTML`).not.toBeNull()
  return (found as RegExpExecArray)[1]
}

/** The text of every style element of `html`, joined. */
export function readSentCss(html: string): string {
  return [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]).join('\n')
}

/** The text of every style element of the document and the rules the browser holds, joined. */
async function readLiveCss(page: Page): Promise<string> {
  return page.evaluate(() =>
    [...document.querySelectorAll('style')]
      .flatMap((element) => [
        element.textContent ?? '',
        ...[...(element.sheet?.cssRules ?? [])].map((rule) => rule.cssText),
      ])
      .join('\n')
  )
}

/**
 * The page was built and rendered with the default style configured after the components that define
 * styled components; the first HTML and the hydrated page make the same classes and the same variables,
 * with the marked part written as its real value and given no variable on either side.
 */
export async function runConfigScenario(page: Page, tools: ConfigTools): Promise<void> {
  const response = await tools.request.get(`http://localhost:${tools.port}/config`)
  expect(response.status(), 'the status of /config').toBe(200)
  const html = await response.text()
  const sentCss = readSentCss(html)

  // The first HTML: the root theme declares the tokens, not the marked part, which the client badge's
  // rule has as its real value.
  expect(sentCss).toContain('--cfg-palette-primary:#1b5fd1')
  expect(sentCss).not.toContain('--cfg-breakpoints')
  expect(sentCss).toMatch(/width:840px/)
  expect(html).toContain(
    '<code data-testid="cfg-server-theme">{&quot;md&quot;:&quot;840px&quot;}</code>'
  )
  expect(html).toContain(
    '<code data-testid="cfg-client-theme">{&quot;md&quot;:&quot;840px&quot;}</code>'
  )
  expect(readSentClass(html, 'cfg-card')).toContain('cfg-card')

  await page.goto('/config')
  await page.getByTestId('cfg-card').waitFor()
  await waitForHydrated(page)

  // The hydrated page keeps the classes the server sent, and writes no variable for the marked part.
  for (const testId of TEST_IDS) {
    const classes = await page.getByTestId(testId).getAttribute('class')
    expect(classes, `the class of ${testId} after hydration`).toBe(readSentClass(html, testId))
  }
  expect(await readLiveCss(page)).not.toContain('--cfg-breakpoints')
  const read = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement)
    const card = getComputedStyle(document.querySelector('[data-testid="cfg-card"]') as Element)
    const badge = getComputedStyle(document.querySelector('[data-testid="cfg-badge"]') as Element)
    return {
      primary: root.getPropertyValue('--cfg-palette-primary').trim(),
      breakpoint: root.getPropertyValue('--cfg-breakpoints-md').trim(),
      cardColor: card.color,
      badgeWidth: badge.width,
      server: document.querySelector('[data-testid="cfg-server-theme"]')?.textContent,
      client: document.querySelector('[data-testid="cfg-client-theme"]')?.textContent,
    }
  })
  expect(read).toEqual({
    primary: '#1b5fd1',
    breakpoint: '',
    cardColor: 'rgb(27, 95, 209)',
    badgeWidth: '840px',
    server: '{"md":"840px"}',
    client: '{"md":"840px"}',
  })
}
