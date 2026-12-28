import { NO_NATIVE_TRIGGER } from '../helpers/enter'
import { expect, test } from '../helpers/test'

// `on('enter')` on the prerendered `/motion` page with scripting off, in a browser with no native trigger:
// nothing sets `data-umber-in-view`, so the fallback lets the animation run on load.
test.use({ launchOptions: NO_NATIVE_TRIGGER, javaScriptEnabled: false })

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`motion: with JavaScript off and no native trigger, the enter element is shown with no scroll (reduced motion: ${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion })
    await page.goto('/motion')
    const element = page.getByTestId('motion-enter')
    expect(await page.evaluate(() => CSS.supports('(timeline-trigger: --x view())'))).toBe(false)
    expect(await page.evaluate(() => matchMedia('(scripting: none)').matches)).toBe(true)
    await expect(element).not.toBeInViewport()
    await expect(element).toHaveCSS('opacity', '1')
    await expect(element).not.toHaveAttribute('data-umber-in-view')
    await expect(element).toHaveCSS('animation-play-state', 'running')
    // Reduced motion still wins: the animation takes no time.
    const duration = reducedMotion === 'reduce' ? '0s' : '0.2s'
    await expect(element).toHaveCSS('animation-duration', duration)
  })
}
