import type { Page } from '@playwright/test'
import { expectEnter, hasNativeTrigger } from './enter'
import { expect } from './test'

/**
 * `on('enter')` in server components only, on `/enter` of the App Router fixture, in a browser with no
 * native trigger: on a direct load, and after a navigation in the browser from a page that has none.
 */
export const SERVER_ENTER_SCENARIOS = [
  {
    title: 'a direct load plays an element of a server component when it is scrolled to',
    async run(page: Page, base: string): Promise<void> {
      await page.goto(`${base}/enter`)
      await expect(page.locator('html[data-hydrated]')).toHaveCount(1)
      expect(await hasNativeTrigger(page)).toBe(false)
      await expectEnter(page, 'Entering')
    },
  },
  {
    title:
      'a navigation in the browser plays an element of a server component when it is scrolled to',
    async run(page: Page, base: string): Promise<void> {
      await page.goto(`${base}/enter/start`)
      await expect(page.locator('html[data-hydrated]')).toHaveCount(1)
      await page.evaluate(() => (document.body.dataset.kept = 'true'))
      await page.getByTestId('link-enter').click()
      await expectEnter(page, 'Entering')
      // The same document: the link did not load a new one.
      await expect(page.locator('body[data-kept]')).toHaveCount(1)
    },
  },
  {
    title: 'an element whose on() comes through a package that re-exports motion plays too',
    async run(page: Page, base: string): Promise<void> {
      await page.goto(`${base}/enter/umbrella`)
      await expect(page.locator('html[data-hydrated]')).toHaveCount(1)
      await expectEnter(page, 'Entering through an umbrella')
    },
  },
]
