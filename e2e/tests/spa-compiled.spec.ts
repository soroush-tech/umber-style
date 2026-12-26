import type { Page } from '@playwright/test'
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

/** The class and each computed property of each element, as text, by element and property. */
type ElementStyles = Record<string, string>

/** The class and every computed property of each element of the app, with the animations at one moment. */
async function readElements(page: Page): Promise<ElementStyles> {
  return page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      animation.pause()
      animation.currentTime = 500
    }
    const styles: Record<string, string> = {}
    for (const [index, element] of document
      .querySelectorAll('html, body, main, main *')
      .entries()) {
      const text = element.children.length > 0 ? '' : element.textContent
      const key = `${index} ${element.tagName.toLowerCase()} "${text}"`
      styles[`${key} class`] = element.className
      const computed = getComputedStyle(element)
      for (const name of computed) styles[`${key} ${name}`] = computed.getPropertyValue(name)
    }
    return styles
  })
}

/**
 * The lines in which `compiled` differs from `plain`. The compiled build may declare more variables of the
 * theme: those of every class of the CSS files, also of a component that is not on the page.
 */
function listDifferences(plain: ElementStyles, compiled: ElementStyles): string[] {
  return [...new Set([...Object.keys(plain), ...Object.keys(compiled)])]
    .filter((name) => plain[name] !== compiled[name])
    .filter((name) => name in plain || !/ --umber-[\w-]+$/.test(name))
    .map((name) => `${name}: ${plain[name]}  !=  ${compiled[name]}`)
}

/** What `readElements` gives for the page at rest, and then with the pointer over each element that has a hover rule. */
async function readStates(page: Page): Promise<ElementStyles[]> {
  const states = [await readElements(page)]
  for (const target of await page.locator('[data-hover]').all()) {
    await target.hover()
    states.push(await readElements(page))
  }
  return states
}

/** The class and animation names that the rules of the CSS files and of the adopted style sheets are for. */
async function readRuleNames(page: Page) {
  return page.evaluate(() => {
    const listNames = (rules: CSSRuleList): string[] =>
      [...rules].flatMap((rule) => {
        if (rule instanceof CSSKeyframesRule) return [`@keyframes ${rule.name}`]
        if (rule instanceof CSSStyleRule) return rule.selectorText.match(/\.[\w-]+/g) ?? []
        return 'cssRules' in rule ? listNames(rule.cssRules as CSSRuleList) : []
      })
    const files = [...document.styleSheets].filter(({ href }) => href !== null)
    return {
      files: files.map((sheet) => [...new Set(listNames(sheet.cssRules))]),
      adopted: document.adoptedStyleSheets.flatMap((sheet) => listNames(sheet.cssRules)),
      styleElements: document.querySelectorAll('style').length,
    }
  })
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
