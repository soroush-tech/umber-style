import type { Browser, Page } from '@playwright/test'
import { type ElementStyles, listDifferences, readRuleNames, readStates } from '../helpers/builds'
import { createPolicy, injectNonce } from '../helpers/staticNonce'
import { collectConsoleProblems, expect, test } from '../helpers/test'

// One source built with the plugin of `@umber-style/vite-react` and without it (on a port of its own), as a
// page that is prerendered into the `index.html` of Vite and as a document that React streams.
const COMPILED = 'http://localhost:4110/'
const PLAIN = 'http://localhost:4111/'
const PAGES = ['prerendered', 'streamed'] as const

/** The two sides of the breakpoint of the theme (800px), both above that of the nested one (500px). */
const WIDTHS = [1000, 640]

/** A promise, and what fulfils it. */
function createGate() {
  let open = () => {}
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return { opened, open }
}

/** Holds back the scripts of `page` whose path matches `pattern`, until the gate returned is opened. */
async function holdScripts(page: Page, pattern: RegExp) {
  const gate = createGate()
  await page.route(pattern, async (route) => {
    await gate.opened
    await route.continue()
  })
  return gate
}

const waitForMark = (page: Page, name: string) =>
  page.waitForFunction((wanted) => window.marks?.includes(wanted), name)

declare global {
  interface Window {
    marks?: string[]
  }
}

/** The text that is there once the last boundary is. */
const waitForWhole = async (page: Page) => {
  await expect(page.getByText('Late with a gap')).toBeVisible()
  await expect(page.getByText('Card with props')).toBeVisible()
}

/** How many CSS files the page has loaded. */
const waitForFiles = (page: Page, count: number) =>
  page.waitForFunction(
    (wanted) => [...document.styleSheets].filter(({ href }) => href !== null).length === wanted,
    count
  )

type Steps = Record<string, ElementStyles[]>

/** The styles of the page at `base + name` at each step of its life. */
async function walkPage(page: Page, base: string, name: string): Promise<Steps> {
  const steps: Steps = {}
  const isCompiled = base === COMPILED
  const read = async (step: string) => {
    steps[step] = await readStates(page)
    await page.mouse.move(0, 0)
  }
  await page.unrouteAll()
  const lazy = await holdScripts(page, /\/assets\/LazyCard-[^/]+\.js$/)
  const all = await holdScripts(page, /\/assets\/(?!LazyCard-)[^/]+\.js$/)
  // The scripts are part of the load, so its end is not waited for.
  await page.goto(base + name, { waitUntil: 'commit' })
  await waitForWhole(page)
  expect(await page.evaluate(() => window.marks), 'nothing has hydrated').toBeUndefined()
  await read('before hydration')
  all.open()
  await waitForMark(page, 'app')
  // The CSS file of the lazy chunk is there before its script: it is the last style of the head.
  await waitForFiles(page, isCompiled ? 2 : 0)
  expect(await page.evaluate(() => window.marks)).not.toContain('lazy')
  await read('hydrated, with the CSS file of the lazy chunk')
  lazy.open()
  await waitForMark(page, 'lazy')
  await read('hydrated, with the lazy chunk')
  await page.getByRole('button', { name: 'Change' }).click()
  await read('after a change of the props')
  await page.getByRole('button', { name: 'Open' }).click()
  await expect(page.getByText('Note with a gap')).toHaveCount(2)
  await waitForFiles(page, isCompiled ? 3 : 0)
  await read('after a chunk that only the browser renders')
  return steps
}

/** Expects each step of `compiled` to have the classes and the computed styles of `plain`. */
function expectSameSteps(compiled: Steps, plain: Steps): void {
  expect(Object.keys(compiled)).toEqual(Object.keys(plain))
  for (const [step, states] of Object.entries(plain)) {
    expect(states.length, 'a state for each element that is hovered').toBeGreaterThan(3)
    const distinct = new Set(states.map((state) => JSON.stringify(state)))
    expect(distinct.size, 'each hover changes a style').toBe(states.length)
    expect(compiled[step]).toHaveLength(states.length)
    const differences = states.map((state, index) => listDifferences(state, compiled[step][index]))
    expect.soft(differences, step).toEqual(states.map(() => []))
  }
}

for (const name of PAGES) {
  for (const width of WIDTHS) {
    test(`the ${name} page has the classes and computed styles of the build without the plugin at each step, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      const plain = await walkPage(page, PLAIN, name)
      expectSameSteps(await walkPage(page, COMPILED, name), plain)
    })
  }

  test(`the ${name} page is the same with scripts off`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    const steps: Record<string, Steps> = {}
    for (const base of [PLAIN, COMPILED]) {
      await page.goto(base + name)
      await expect(page.getByText('Another breakpoint')).toBeVisible()
      steps[base] = { 'scripts off': await readStates(page) }
      await page.mouse.move(0, 0)
    }
    expect((await readRuleNames(page)).files, 'the CSS file is linked').toHaveLength(1)
    expectSameSteps(steps[COMPILED], steps[PLAIN])
    await context.close()
  })
}

// React does not wait for a boundary whose props change: the browser renders it, and what the server sends
// for it, its base class too, arrives after the class that the browser made of its props.
for (const isRendered of [false, true]) {
  const who = isRendered ? 'that the browser rendered before it arrived' : 'that arrives'
  test(`a boundary ${who} after the page has hydrated has the styles of the build without the plugin`, async ({
    page,
  }) => {
    const steps: Record<string, Steps> = {}
    for (const base of [PLAIN, COMPILED]) {
      // The document is not whole until the boundary is.
      await page.goto(`${base}streamed?delay=3000`, { waitUntil: 'commit' })
      await waitForMark(page, 'lazy')
      await expect(page.getByText('Late with a gap'), 'it is not here yet').toHaveCount(0)
      if (isRendered) {
        await page.getByRole('button', { name: 'Change' }).click()
        await waitForWhole(page)
        const html = await page.content()
        expect(html, 'the server has not sent it').not.toMatch(/data-href="[^"]*umber-late-root-/)
      }
      await page.waitForLoadState('load')
      await waitForWhole(page)
      await expect(page.locator('style[media="not all"]')).toHaveCount(0)
      const html = await page.content()
      expect(html, 'the server has sent it').toMatch(/data-href="[^"]*umber-late-root-/)
      steps[base] = { whole: await readStates(page) }
      await page.mouse.move(0, 0)
    }
    expectSameSteps(steps[COMPILED], steps[PLAIN])
  })
}

test('the base classes come from the files, and the props classes of the server are copied', async ({
  page,
}) => {
  for (const name of PAGES) {
    await page.goto(COMPILED + name)
    await waitForMark(page, 'lazy')
    const { files, adopted } = await readRuleNames(page)
    expect(files, 'the file of the page and that of the lazy chunk').toHaveLength(2)
    expect(files.flat()).toContainEqual(expect.stringMatching(/^\.umber-card-root-/))
    expect(adopted.length).toBeGreaterThan(0)
    expect(
      adopted.filter((rule) => files.flat().includes(rule)),
      'no rule of a file is in an adopted sheet'
    ).toEqual([])
    const { className } = await page
      .getByText('Card with props')
      .evaluate((element) => ({ className: element.className }))
    const [base, props] = className.split(' ')
    expect(files.flat()).toContain(`.${base}`)
    expect(adopted).toContain(`.${props}`)
    await page.goto(PLAIN + name)
    await waitForMark(page, 'lazy')
    const plain = await readRuleNames(page)
    expect([plain.files, plain.adopted]).toEqual([[], []])
  }
})

for (const name of PAGES) {
  test(`the ${name} page has the first color and width of its props in its HTML, and the browser changes them`, async ({
    browser,
    page,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const still = await context.newPage()
    for (const base of [PLAIN, COMPILED]) {
      await still.goto(base + name)
      await page.goto(base + name)
      await waitForMark(page, 'lazy')
      for (const shown of [still, page]) {
        await expect(shown.getByRole('button', { name: 'Variant' })).toHaveCSS(
          'background-color',
          'rgb(0, 0, 0)'
        )
        await expect(shown.getByText('Box', { exact: true })).toHaveCSS('width', '200px')
      }
      await page.getByRole('button', { name: 'Variant' }).click()
      await page.getByLabel('Width').fill('320')
      await expect(page.getByRole('button', { name: 'Variant' })).toHaveCSS(
        'background-color',
        'rgb(99, 81, 71)'
      )
      await expect(page.getByText('Box', { exact: true })).toHaveCSS('width', '320px')
    }
    await context.close()
    const { files, adopted } = await readRuleNames(page)
    for (const label of ['variant-button', 'width-box']) {
      const listRules = (rules: string[]) =>
        rules.filter((rule) => rule.startsWith(`.umber-${label}-`))
      expect(listRules(files.flat()), 'the base').toHaveLength(1)
      expect(listRules(adopted), 'the value of the server and that of the browser').toHaveLength(2)
    }
  })
}

test('a chunk that only the browser renders has the variables of its theme, on a page whose server used none of them', async ({
  page,
}) => {
  await page.goto(`${COMPILED}prerendered`)
  await waitForMark(page, 'lazy')
  await page.getByRole('button', { name: 'Open' }).click()
  const notes = page.getByText('Note', { exact: true })
  await expect(notes).toHaveCount(2)
  await expect(notes.first()).toHaveCSS('color', 'rgb(122, 61, 184)')
  await expect(notes.last()).toHaveCSS('color', 'rgb(11, 122, 59)')
})

/** The prerendered page of the build at `base` under a policy with a nonce, which a host writes into the HTML. */
async function openWithPolicy(browser: Browser, base: string) {
  const context = await browser.newContext()
  const page = await context.newPage()
  const { problems } = collectConsoleProblems(page)
  await page.route('**/prerendered', async (route) => {
    const response = await route.fetch()
    const policy = createPolicy('abc').replace('style-src', "style-src 'self'")
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'content-security-policy': policy },
      body: injectNonce(await response.text(), 'abc'),
    })
  })
  await page.goto(`${base}prerendered`)
  await waitForMark(page, 'lazy')
  await page.getByRole('button', { name: 'Change' }).click()
  const states = await readStates(page)
  await context.close()
  return { states, problems }
}

test('a strict policy with a nonce refuses nothing', async ({ browser }) => {
  const plain = await openWithPolicy(browser, PLAIN)
  const compiled = await openWithPolicy(browser, COMPILED)
  expect(compiled.problems).toEqual([])
  expectSameSteps({ policy: compiled.states }, { policy: plain.states })
})
