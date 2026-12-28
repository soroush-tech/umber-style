import type { Page } from '@playwright/test'
import { expect } from './test'

/** Starts Chromium with no native trigger, so that the fallback of `on('enter')` is what plays. */
export const NO_NATIVE_TRIGGER = {
  args: ['--disable-blink-features=AnimationTrigger,TimelineTrigger,CSSAnimationTrigger'],
}

/** Expects the element with `text`, below the view, to be invisible, and to play once scrolled to. */
export async function expectEnter(page: Page, text: string): Promise<void> {
  const element = page.getByText(text, { exact: true })
  await expect(element).toHaveCSS('opacity', '0')
  await element.scrollIntoViewIfNeeded()
  await expect(element).toHaveCSS('opacity', '1')
}

/** Whether the browser of `page` has the native trigger. */
export const hasNativeTrigger = (page: Page) =>
  page.evaluate(() => CSS.supports('(timeline-trigger: --x view())'))
