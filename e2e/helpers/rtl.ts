import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { waitForHydrated } from './navigation'

declare global {
  interface Window {
    /** How many times each client box of the fixture rendered, by its test id. */
    rtlRenders?: Record<string, number>
  }
}

// The scenario of the fixture `next-rtl`: an App Router app configured with the plugin of right to left,
// whose root layout writes `<html dir="rtl">`. A server component and a client component sit under the
// page, and both again under `Direction dir="ltr"` of `@umber-style/react` (a server component); a
// button of a client component writes `dir` on <html>, as the app does when its language changes. Both
// tiers run it, from
// `tests/next-rtl.spec.ts` and `dev-tests/rtl.spec.ts`.

/** The pages of the fixture: one prerendered, one rendered for each request. */
export const RTL_ROUTES = [
  { path: '/', title: 'a prerendered page' },
  { path: '/dynamic', title: 'a page rendered for each request' },
] as const

/** The test ids of the boxes of the page, and the side they start from. */
const BOXES = [
  ['server-box', 'right'],
  ['client-box', 'right'],
  ['nested-server-box', 'left'],
  ['nested-client-box', 'left'],
] as const

/** The classes that the first HTML of `path` gives each box, read from the markup the server sent. */
async function readServerClasses(
  request: APIRequestContext,
  port: number,
  path: string
): Promise<Record<string, string>> {
  const html = await (await request.get(`http://localhost:${port}${path}`)).text()
  expect(html).toContain('<html lang="fa" dir="rtl"')
  const classes: Record<string, string> = {}
  for (const [id] of BOXES) {
    const match = new RegExp(`<div[^>]*data-testid="${id}"[^>]*>`).exec(html)
    expect(match, `the first HTML holds ${id}`).not.toBeNull()
    classes[id] = /class="([^"]*)"/.exec((match as RegExpExecArray)[0])?.[1] ?? ''
  }
  return classes
}

/** How far each box is from the left and from the right edge of its frame, and its border widths. */
async function readBoxes(page: Page) {
  return page.evaluate(
    (ids) =>
      Object.fromEntries(
        ids.map((id) => {
          const box = document.querySelector(`[data-testid="${id}"]`) as HTMLElement
          const frame = (box.parentElement as HTMLElement).getBoundingClientRect()
          const rect = box.getBoundingClientRect()
          const style = getComputedStyle(box)
          return [
            id,
            {
              fromLeft: rect.left - frame.left,
              fromRight: frame.right - rect.right,
              className: box.className,
              borderLeft: style.borderLeftWidth,
              borderRight: style.borderRightWidth,
            },
          ]
        })
      ),
    BOXES.map(([id]) => id)
  )
}

/**
 * Loads `path`, checks that the classes of the first HTML are those after hydration, that the boxes of
 * the page start from the right (left 10 + margin 7 from the right edge, the border on the right) and
 * those of the left-to-right area from the left; then switches the page to left to right by writing
 * `dir` on <html> from a client component, and checks that every box starts from the left with the same
 * class and that no client box rendered again; and that the CSS of the page has both directions.
 */
export async function runRtlScenario(
  page: Page,
  tools: { request: APIRequestContext; port: number },
  path: string
): Promise<void> {
  const serverClasses = await readServerClasses(tools.request, tools.port, path)
  await page.goto(path)
  await waitForHydrated(page)
  const boxes = await readBoxes(page)
  for (const [id, side] of BOXES) {
    const box = boxes[id]
    expect(box.className, `${id} keeps the class of the first HTML`).toBe(serverClasses[id])
    const start = side === 'right' ? box.fromRight : box.fromLeft
    expect(start, `${id} starts 17px from the ${side}`).toBe(17)
    expect(side === 'right' ? box.borderRight : box.borderLeft).toBe('3px')
  }
  // The app writes `dir` on <html>: the page mirrors, its classes stay, and no styled component renders.
  const before = await page.evaluate(() => ({ ...window.rtlRenders }))
  await page.getByTestId('direction-switch').click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  const switched = await readBoxes(page)
  for (const [id] of BOXES) {
    expect(switched[id].className, `${id} keeps its class`).toBe(serverClasses[id])
    expect(switched[id].fromLeft, `${id} starts 17px from the left`).toBe(17)
    expect(switched[id].borderLeft).toBe('3px')
  }
  expect(await page.evaluate(() => ({ ...window.rtlRenders }))).toEqual(before)
  const css = await page.evaluate(() =>
    [...document.querySelectorAll('style')].map((element) => element.textContent).join('')
  )
  expect(css).toContain(':where(:dir(rtl)){')
  expect(css).toContain('@supports not selector(:dir(ltr))')
}
