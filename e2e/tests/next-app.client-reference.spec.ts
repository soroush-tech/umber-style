import { expect, test } from '../helpers/test'

// `styled()` over a client component in a server file, with `configure({ cache })` (#376): the style of
// the server file wins over the component's own on a full load, where the server renders both builds in
// one process, and after a client-side navigation, where the browser renders the component. A production
// build of React says nothing of a class that differs, so the classes of the two are compared.
test('styled() over a client component: the class and the size of a full load and of a navigation', async ({
  page,
}) => {
  const wide = page.getByTestId('wide')

  await page.goto('/client-reference')
  await expect(page.locator('html[data-hydrated]')).toHaveCount(1)
  await expect(wide).toHaveCSS('font-size', '13px')
  const loaded = await wide.getAttribute('class')

  await page.goto('/client-reference/other')
  await expect(page.locator('html[data-hydrated]')).toHaveCount(1)
  await page.getByTestId('link-client-reference').click()
  await expect(wide).toHaveCSS('font-size', '13px')
  await expect(wide).toHaveAttribute('class', loaded ?? '')
})
