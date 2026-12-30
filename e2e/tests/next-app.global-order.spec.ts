import type { Page } from '@playwright/test'
import { expect, test } from '../helpers/test'

// A `Global` of a client component wins over a `Global` of a server component that sets the same
// property of the same selector, wherever the two style elements stand in the document; and a styled
// `body` of a server layout wins over both (#369). The pages are those under `app/(global-order)`.

const CLIENT_COLOR = 'rgb(0, 0, 200)'

/** `body` has the client's colour, the server's letter spacing of `spacing` and the layout's indent. */
async function expectBody(page: Page, spacing: string) {
  const body = page.locator('body')
  await expect(body).toHaveCSS('letter-spacing', spacing)
  await expect(body).toHaveCSS('color', CLIENT_COLOR)
  await expect(body).toHaveCSS('text-indent', '2px')
}

test.describe('the order of the Global of a server and of a client component', () => {
  test('(go1) on a first load the client wins', async ({ page }) => {
    await page.goto('/global-order')
    await page.waitForSelector('html[data-hydrated="true"]')
    await expectBody(page, '3px')
  })

  test.describe('with scripting disabled', () => {
    test.use({ javaScriptEnabled: false })

    test('(go2) the client wins in the HTML as sent', async ({ page }) => {
      await page.goto('/global-order')
      await expectBody(page, '3px')
    })
  })

  test('(go3) a server Global that a navigation brings late does not win', async ({ page }) => {
    await page.goto('/global-order')
    await page.waitForSelector('html[data-hydrated="true"]')
    await page.getByTestId('link-global-order-late').click()
    await expect(page.getByTestId('late-global')).toBeVisible()
    await expectBody(page, '5px')
    await page.getByTestId('link-global-order').click()
    await expect(page.getByTestId('page-global-order')).toBeVisible()
    await expectBody(page, '3px')
  })

  test('(go4) the value of the server shows again when the client Global unmounts', async ({
    page,
  }) => {
    await page.goto('/global-order')
    await page.waitForSelector('html[data-hydrated="true"]')
    const body = page.locator('body')
    await expect(body).toHaveCSS('word-spacing', '1px')
    await page.getByTestId('global-order-toggle').click()
    await expect(body).toHaveCSS('word-spacing', '7px')
    await page.getByTestId('global-order-toggle').click()
    await expect(body).toHaveCSS('word-spacing', '1px')
  })
})
