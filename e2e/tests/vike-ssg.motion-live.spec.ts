import type { Browser, Page } from '@playwright/test'
import { waitForHydrated } from '../helpers/navigation'
import { expect, test } from '../helpers/test'

// The live motion of @umber-style/motion on the Vike fixture (`/motion-live`), prerendered: a pointer
// that scrubs an animation, a spring retargeted in flight, `scrollTo`, `attrEffect` and a colour from
// `mapValue`. Every value is a CSS variable: the markup never has a `style` attribute, and the one thing
// written on an element from script, through the CSSOM, is the variable of a value that the element reads.

const ROUTE = '/motion-live'

/** The elements whose style attribute holds more than the variable of a live value, which the engine sets from script. */
const styleAttributes = (page: Page) =>
  page.evaluate(
    () =>
      [...document.querySelectorAll<HTMLElement>('[style]')].filter((element) =>
        [...element.style].some((name) => !name.startsWith('--'))
      ).length
  )

/** The horizontal translation, in pixels, that the browser computes for the element. */
const translateOf = (page: Page, testId: string) =>
  page
    .getByTestId(testId)
    .evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).m41)

const backgroundOf = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((element) => getComputedStyle(element).backgroundColor)

async function openScripted(page: Page): Promise<void> {
  await page.goto(ROUTE)
  await page.getByTestId('page-motion-live').waitFor()
  await waitForHydrated(page)
}

async function openPlain(browser: Browser, port: number) {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: `http://localhost:${port}`,
  })
  const page = await context.newPage()
  await page.goto(ROUTE)
  await page.getByTestId('page-motion-live').waitFor()
  return { page, close: () => context.close() }
}

test('motion-live: the first HTML has no style attribute and the page has none but a variable after hydration', async ({
  page,
  request,
}) => {
  const html = await (await request.get(ROUTE)).text()
  expect(html).not.toMatch(/\sstyle=/)
  await openScripted(page)
  expect(await styleAttributes(page)).toBe(0)
})

test('motion-live: the scrubbed element follows the pointer, and no style attribute appears', async ({
  page,
}) => {
  await openScripted(page)
  const width = page.viewportSize()!.width
  // Before the pointer has moved the value is 0.5: the middle of 300px.
  await expect.poll(() => translateOf(page, 'live-scrubbed')).toBeCloseTo(150, 0)
  await page.mouse.move(width * 0.1, 100)
  await expect.poll(() => translateOf(page, 'live-scrubbed')).toBeCloseTo(30, 0)
  await page.mouse.move(width * 0.9, 100)
  await expect.poll(() => translateOf(page, 'live-scrubbed')).toBeCloseTo(270, 0)
  expect(await styleAttributes(page)).toBe(0)
})

test('motion-live: a spring retargeted in flight keeps its direction, never jumps, and settles at the new target', async ({
  page,
}) => {
  await openScripted(page)
  expect(await translateOf(page, 'live-ball')).toBe(0)
  // From the page, in one task: start the spring, then on every frame click the retarget once the
  // ball is on its way, and record. Starting it here keeps a slow round trip from losing frames.
  const samples = await page.evaluate(
    () =>
      new Promise<{ positions: number[]; retargetedAt: number }>((resolve) => {
        const ball = document.querySelector('[data-testid="live-ball"]')!
        const retarget = document.querySelector<HTMLElement>(
          '[data-testid="live-spring-retarget"]'
        )!
        document.querySelector<HTMLElement>('[data-testid="live-spring-start"]')!.click()
        const positions: number[] = []
        let retargetedAt = -1
        let still = 0
        const read = () => new DOMMatrix(getComputedStyle(ball).transform).m41
        const tick = () => {
          const position = read()
          if (retargetedAt < 0 && position > 30) {
            retargetedAt = positions.length
            retarget.click()
          }
          positions.push(position)
          const last = positions.at(-2)
          still = retargetedAt >= 0 && last === position ? still + 1 : 0
          if (still >= 10 || positions.length > 600) {
            resolve({ positions, retargetedAt })
          } else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
  )
  const { positions, retargetedAt } = samples
  // Retargeted in flight: on its way, before it reached the first target (200).
  expect(retargetedAt).toBeGreaterThanOrEqual(0)
  expect(positions[retargetedAt]!).toBeLessThan(200)
  // Never goes back, even across the retarget (the spring is overdamped).
  for (let index = 1; index < positions.length; index += 1) {
    expect(positions[index]).toBeGreaterThanOrEqual(positions[index - 1]! - 0.01)
  }
  // Moves on across the retarget: it does not stop, it does not restart from 0.
  expect(positions[retargetedAt + 5]!).toBeGreaterThan(positions[retargetedAt]!)
  // Without the retarget it would settle at 200: it goes past it, and settles at 400.
  expect(Math.max(...positions)).toBeGreaterThan(200)
  expect(positions.at(-1)).toBeCloseTo(400, 1)
  expect(await styleAttributes(page)).toBe(0)
})

test('motion-live: scrollTo brings the target into view', async ({ page }) => {
  await openScripted(page)
  const top = () => page.getByTestId('live-target').evaluate((el) => el.getBoundingClientRect().top)
  const height = page.viewportSize()!.height
  expect(await top()).toBeGreaterThan(height)
  await page.getByTestId('live-scroll').click()
  await expect.poll(top).toBeLessThan(height)
  await expect.poll(top).toBeCloseTo(0, 0)
  expect(await styleAttributes(page)).toBe(0)
})

test('motion-live: aria-valuenow and the colour follow the value', async ({ page }) => {
  await openScripted(page)
  const meter = page.getByTestId('live-meter')
  await expect(meter).toHaveAttribute('aria-valuenow', '0')
  const first = await backgroundOf(page, 'live-swatch')
  await page.getByTestId('live-level').click()
  await expect(meter).toHaveAttribute('aria-valuenow', '100')
  await expect.poll(() => backgroundOf(page, 'live-swatch')).not.toBe(first)
  const channels = (await backgroundOf(page, 'live-swatch')).match(/\d+(\.\d+)?/g)!.map(Number)
  // From red to blue: the red is gone and the blue is there.
  expect(channels[0]).toBeLessThan(5)
  expect(channels[2]).toBeGreaterThan(250)
  expect(await styleAttributes(page)).toBe(0)
})

test('motion-live: with JavaScript off the page renders its static state, with no style attribute', async ({
  browser,
  fixture,
}) => {
  const plain = await openPlain(browser, fixture.port)
  // The values are at their first number: 0.5 of the scrub, 0 of the spring, 0 of the level.
  expect(await translateOf(plain.page, 'live-scrubbed')).toBeCloseTo(150, 0)
  expect(await translateOf(plain.page, 'live-ball')).toBe(0)
  await expect(plain.page.getByTestId('live-meter')).toHaveAttribute('aria-valuenow', '0')
  expect(await styleAttributes(plain.page)).toBe(0)
  await plain.close()
})
