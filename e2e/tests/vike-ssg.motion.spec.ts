import type { Browser, Page } from '@playwright/test'
import { waitForHydrated } from '../helpers/navigation'
import { expect, test } from '../helpers/test'

// The page of @umber-style/motion of the Vike fixture (`/motion`), prerendered, with JavaScript on and off:
// an element that enters below the fold, a heading driven by the scroll of its section, a staggered list
// and a hover. Everything but the observer of the enter fallback is CSS in the first HTML.

const ROUTE = '/motion'

/** The `animation-delay` the browser computes for each of the five items: 0, 80, 160, 240 and 320 ms. */
const DELAYS = ['0s', '0.08s', '0.16s', '0.24s', '0.32s']

const opacityOf = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((element) => Number(getComputedStyle(element).opacity))

const hasNativeTrigger = (page: Page) =>
  page.evaluate(() => CSS.supports('(timeline-trigger: --x view())'))

/** The page loaded with JavaScript on and hydrated. */
async function openScripted(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await page.getByTestId('page-motion').waitFor()
  await waitForHydrated(page)
}

/** The page loaded in a context with scripting disabled, which the protocol still drives. */
async function openPlain(browser: Browser, port: number) {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: `http://localhost:${port}`,
  })
  const page = await context.newPage()
  await page.goto(ROUTE)
  await page.getByTestId('page-motion').waitFor()
  return { page, close: () => context.close() }
}

/**
 * Jumps to the element so that it lands in the middle of the viewport, as an anchor link or `scrollIntoView`
 * does: the trigger range covers the whole time any part of it is in view, so the landing starts it.
 */
async function jumpTo(page: Page, testId: string): Promise<void> {
  await page.getByTestId(testId).evaluate((element) => {
    window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - innerHeight / 2)
  })
}

test('motion: the first HTML has no style attribute and the page renders none after hydration', async ({
  page,
  request,
}) => {
  const html = await (await request.get(ROUTE)).text()
  expect(html).not.toMatch(/\sstyle=/)
  await openScripted(page)
  expect(await page.locator('[style]').count()).toBe(0)
})

test('motion: the five items of the list have the staggered delays in the first HTML, with and without script', async ({
  page,
  browser,
  fixture,
}) => {
  await openScripted(page)
  const delays = (target: Page) =>
    target
      .getByTestId('motion-item')
      .evaluateAll((items) => items.map((item) => getComputedStyle(item).animationDelay))
  expect(await delays(page)).toEqual(DELAYS)

  const plain = await openPlain(browser, fixture.port)
  expect(await delays(plain.page)).toEqual(DELAYS)
  expect(await plain.page.locator('[style]').count()).toBe(0)
  await plain.close()
})

test('motion: hovering the button reaches the end value of its transition', async ({ page }) => {
  await openScripted(page)
  expect(await opacityOf(page, 'motion-hover')).toBe(1)
  await page.getByTestId('motion-hover').hover()
  await expect.poll(() => opacityOf(page, 'motion-hover')).toBe(0.5)
  await page.mouse.move(1, 1)
  await expect.poll(() => opacityOf(page, 'motion-hover')).toBe(1)
})

test('motion: with script, the element that enters is held at its first keyframe, then plays to its end once scrolled into view', async ({
  page,
}, info) => {
  await openScripted(page)
  info.annotations.push({
    type: 'enter path',
    description: (await hasNativeTrigger(page)) ? 'native timeline-trigger' : 'observer fallback',
  })
  expect(await opacityOf(page, 'motion-enter')).toBe(0)
  await jumpTo(page, 'motion-enter')
  await expect.poll(() => opacityOf(page, 'motion-enter')).toBe(1)
})

test('motion: with JavaScript off, the enter element is played by the native trigger where the browser has one, and held at its first keyframe where it has not (the documented limit of the fallback)', async ({
  browser,
  fixture,
}, info) => {
  const plain = await openPlain(browser, fixture.port)
  const native = await hasNativeTrigger(plain.page)
  info.annotations.push({
    type: 'enter path',
    description: native ? 'native timeline-trigger' : 'held, the fallback needs script',
  })
  expect(await opacityOf(plain.page, 'motion-enter')).toBe(0)
  await jumpTo(plain.page, 'motion-enter')
  if (native) {
    await expect.poll(() => opacityOf(plain.page, 'motion-enter')).toBe(1)
  } else {
    await plain.page.waitForTimeout(600)
    expect(await opacityOf(plain.page, 'motion-enter')).toBe(0)
  }
  await plain.close()
})

/** The opacity of the heading of the parallax at three places in the scroll: before, inside and after its range. */
async function parallaxOpacities(page: Page): Promise<[number, number, number]> {
  const before = await opacityOf(page, 'motion-parallax')
  await page.getByTestId('motion-section').evaluate((element) => {
    window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 150)
  })
  await page.waitForTimeout(200)
  const inside = await opacityOf(page, 'motion-parallax')
  await page.getByTestId('motion-enter').evaluate((element) => element.scrollIntoView())
  await page.waitForTimeout(200)
  const after = await opacityOf(page, 'motion-parallax')
  return [before, inside, after]
}

test('motion: the heading of the section follows the scroll, with script', async ({ page }) => {
  await openScripted(page)
  const [before, inside, after] = await parallaxOpacities(page)
  expect(before).toBeCloseTo(0.2, 2)
  expect(inside).toBeGreaterThan(0.2)
  expect(inside).toBeLessThan(1)
  expect(after).toBeCloseTo(1, 2)
})

test('motion: the heading of the section follows the scroll with JavaScript off too, which is CSS only', async ({
  browser,
  fixture,
}) => {
  const plain = await openPlain(browser, fixture.port)
  const [before, inside, after] = await parallaxOpacities(plain.page)
  expect(before).toBeCloseTo(0.2, 2)
  expect(inside).toBeGreaterThan(0.2)
  expect(inside).toBeLessThan(1)
  expect(after).toBeCloseTo(1, 2)
  await plain.close()
})
