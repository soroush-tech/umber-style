import type { Page } from '@playwright/test'
import { listDifferences, readRuleNames, readStates } from '../helpers/builds'
import { expectEnter, hasNativeTrigger } from '../helpers/enter'
import { test, expect } from '../helpers/test'

// One source built with the plugin of `@umber-style/vite-react` (at `/`) and without it (at `/plain/`): the
// static base classes are in CSS files in the first and written by the run time in the second.
const COMPILED = '/'
const PLAIN = '/plain/'

/** The two sides of the breakpoint of the theme (800px), both above that of the nested one (500px). */
const WIDTHS = [1000, 640]

/** The ways to a page: loaded directly, or reached from the other one. */
const VISITS = {
  'the first page': ['home'],
  'the lazy page': ['lazy'],
  'the lazy page from the first': ['home', 'lazy'],
  'the first page after the lazy one': ['home', 'lazy', 'home'],
} as const

type PageName = 'home' | 'lazy'

const TITLES: Record<PageName, string> = { home: 'Home', lazy: 'Lazy' }

/** Loads the first page of `visit` from the build at `base`, and follows the links to the others. */
async function visitPages(page: Page, base: string, visit: readonly PageName[]): Promise<void> {
  const [first, ...rest] = visit
  // A change of the hash alone loads nothing.
  await page.goto('about:blank')
  await page.goto(`${base}#${first}`)
  await expect(page.getByRole('heading', { name: TITLES[first] })).toBeVisible()
  for (const name of rest) {
    await page.getByRole('link', { name: TITLES[name] }).click()
    await expect(page.getByRole('heading', { name: TITLES[name] })).toBeVisible()
  }
  await page.mouse.move(0, 0)
}

for (const [name, visit] of Object.entries(VISITS)) {
  for (const width of WIDTHS) {
    test(`${name} has the classes and computed styles of the build without the plugin, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await visitPages(page, PLAIN, visit)
      const plain = await readStates(page)
      await visitPages(page, COMPILED, visit)
      const compiled = await readStates(page)
      expect(plain.length, 'a state for each element that is hovered').toBeGreaterThan(3)
      const distinct = new Set(plain.map((state) => JSON.stringify(state)))
      expect(distinct.size, 'each hover changes a style').toBe(plain.length)
      expect(compiled).toHaveLength(plain.length)
      for (const [index, state] of plain.entries()) {
        expect(listDifferences(state, compiled[index]), `state ${index}`).toEqual([])
      }
    })
  }
}

test('no rule of a CSS file is written again by the run time, on either page', async ({ page }) => {
  await visitPages(page, COMPILED, ['home'])
  const home = await readRuleNames(page)
  expect(home.files, 'the lazy file is not loaded yet').toHaveLength(1)
  await visitPages(page, COMPILED, ['home', 'lazy'])
  const lazy = await readRuleNames(page)
  expect(lazy.files).toHaveLength(2)
  for (const { files, adopted, styleElements } of [home, lazy]) {
    expect(files.flat().some((rule) => rule.startsWith('@keyframes pulse-'))).toBe(true)
    expect(adopted.length, 'the run time writes the props classes').toBeGreaterThan(0)
    expect(adopted.filter((rule) => files.flat().includes(rule))).toEqual([])
    expect(styleElements, 'nothing is in a style element').toBe(0)
  }
  const [entry, chunk] = lazy.files
  expect(
    entry.filter((rule) => chunk.includes(rule)),
    'one class is in both files'
  ).toEqual([expect.stringMatching(/^\.umber-tag-root-/)])
})

test('what the build cannot hold is written by the run time', async ({ page }) => {
  await visitPages(page, COMPILED, ['home'])
  const { files, adopted } = await readRuleNames(page)
  const listPanels = (rules: string[]) =>
    new Set(rules.filter((rule) => rule.startsWith('.umber-panel-root-')))
  // A module that reads `window` when it is imported, and the base under another breakpoint.
  expect(adopted).toContainEqual(expect.stringMatching(/^\.umber-viewport-root-/))
  expect(files.flat()).not.toContainEqual(expect.stringMatching(/^\.umber-viewport-root-/))
  expect(listPanels(files.flat()).size).toBe(1)
  expect(listPanels(adopted).size).toBe(1)
})

test('the build without the plugin has no CSS file', async ({ page }) => {
  await visitPages(page, PLAIN, ['home', 'lazy'])
  expect((await readRuleNames(page)).files).toEqual([])
})

/** How often the page has read the styles of the base of `Counted`. */
async function readCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { reads: { count: number } }).reads.count)
}

test('the browser does not work out a compiled base again: it reads none of its styles', async ({
  page,
}) => {
  await visitPages(page, PLAIN, ['home'])
  expect(await readCount(page), 'the build without the plugin reads them').toBeGreaterThan(0)
  await visitPages(page, COMPILED, ['home', 'lazy', 'home'])
  await expect(page.getByText('Counted', { exact: true })).toHaveClass(/^umber-counted-root-\w+$/)
  expect(await readCount(page)).toBe(0)
})

test('a base that is another one in Node has the class that the browser makes', async ({
  page,
}) => {
  await visitPages(page, COMPILED, ['home'])
  const { files, adopted } = await readRuleNames(page)
  const [inFile] = files.flat().filter((rule) => rule.startsWith('.umber-sided-root-'))
  const [written] = adopted.filter((rule) => rule.startsWith('.umber-sided-root-'))
  expect(inFile).toBeDefined()
  expect(written).toBeDefined()
  expect(written).not.toBe(inFile)
  const sided = page.getByText('Sided', { exact: true })
  await expect(sided).toHaveClass(written.slice(1))
  await expect(sided).toHaveCSS('text-indent', '12px')
})

test('a prop that changes picks another color, and the base stays the class of the CSS file', async ({
  page,
}) => {
  for (const base of [PLAIN, COMPILED]) {
    await visitPages(page, base, ['home'])
    const button = page.getByRole('button', { name: 'Variant' })
    await expect(button, base).toHaveCSS('background-color', 'rgb(0, 0, 0)')
    await button.click()
    await expect(button, base).toHaveCSS('background-color', 'rgb(99, 81, 71)')
    await button.click()
    await expect(button, base).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  }
  const { files, adopted } = await readRuleNames(page)
  const listRules = (rules: string[]) =>
    rules.filter((rule) => rule.startsWith('.umber-variant-button-'))
  expect(listRules(files.flat()), 'the base').toHaveLength(1)
  expect(listRules(adopted), 'the two colors').toHaveLength(2)
})

test('a value that is typed reaches the style through a prop, and the base stays the class of the CSS file', async ({
  page,
}) => {
  for (const base of [PLAIN, COMPILED]) {
    await visitPages(page, base, ['home'])
    const box = page.getByText('Box', { exact: true })
    await expect(box, base).toHaveCSS('width', '200px')
    await page.getByLabel('Width').fill('320')
    await expect(box, base).toHaveCSS('width', '320px')
  }
  const { files, adopted } = await readRuleNames(page)
  const listRules = (rules: string[]) =>
    rules.filter((rule) => rule.startsWith('.umber-width-box-'))
  expect(listRules(files.flat()), 'the base').toHaveLength(1)
  expect(listRules(adopted), 'the two widths').toHaveLength(2)
})

test('a base with a rule for a theme or a color scheme follows the theme set of the page', async ({
  page,
}) => {
  for (const base of [PLAIN, COMPILED]) {
    await visitPages(page, base, ['home'])
    const schemed = page.getByText('Schemed', { exact: true })
    const named = page.getByText('Named', { exact: true })
    await expect(schemed, base).toHaveCSS('text-indent', '4px')
    await expect(named, base).toHaveCSS('text-indent', '30px')
    // What the choice of the dark theme does; the device prefers light.
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    await expect(schemed, base).toHaveCSS('text-indent', '20px')
    await expect(named, base).toHaveCSS('text-indent', '4px')
  }
})

for (const name of ['enter-object', 'enter-props', 'enter-theme']) {
  test(`${name} plays when it is scrolled to, with the native trigger`, async ({ page }) => {
    await page.goto(`${COMPILED}#${name}`)
    expect(await hasNativeTrigger(page)).toBe(true)
    await expectEnter(page, 'Entering')
  })
}
