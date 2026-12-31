import type { Browser, Page } from '@playwright/test'
import {
  expectSameSteps,
  holdScripts,
  readRuleNames,
  readSentClasses,
  readStates,
  type Steps,
  waitForFiles,
  waitForMark,
} from '../helpers/builds'
import { createPolicy, injectNonce } from '../helpers/staticNonce'
import { collectConsoleProblems, expect, test } from '../helpers/test'

// One Vue source built with the plugin of `@umber-style/vite-vue` and without it (on a port of its own), as a
// page that only the browser renders, a prerendered one and one that the server renders for the request.
const COMPILED = 'http://localhost:4112/'
const PLAIN = 'http://localhost:4113/'
const SENT = ['prerendered', 'server'] as const
const PAGES = [...SENT, 'browser'] as const

/** The two sides of the breakpoint of the theme (800px), both above that of the nested one (500px). */
const WIDTHS = [1000, 640]

/** The text that is there once the lazy component is. */
const waitForWhole = (page: Page) => expect(page.getByText('Card with props')).toBeVisible()

/** The styles of the page at `base + name` at each step of its life. */
async function walkPage(page: Page, base: string, name: (typeof PAGES)[number]): Promise<Steps> {
  const steps: Steps = {}
  const isCompiled = base === COMPILED
  const isSent = name !== 'browser'
  const read = async (step: string) => {
    steps[step] = await readStates(page)
    await page.mouse.move(0, 0)
  }
  await page.unrouteAll()
  const lazy = await holdScripts(page, /\/assets\/LazyCard-[^/]+\.js$/)
  const all = await holdScripts(page, /\/assets\/(?!LazyCard-)[^/]+\.js$/)
  // The scripts are part of the load, so its end is not waited for.
  await page.goto(base + name, { waitUntil: 'commit' })
  if (isSent) {
    await waitForWhole(page)
    // The text can be there before the CSS file that the HTML links.
    await waitForFiles(page, isCompiled ? 1 : 0)
    expect(await page.evaluate(() => window.marks), 'nothing has hydrated').toBeUndefined()
    await read('before hydration')
  }
  all.open()
  await waitForMark(page, 'app')
  // The CSS file of the lazy chunk is there before its script: it is the last style of the head.
  await waitForFiles(page, isCompiled ? 2 : 0)
  expect(await page.evaluate(() => window.marks)).not.toContain('lazy')
  await read('mounted, with the CSS file of the lazy chunk')
  lazy.open()
  await waitForMark(page, 'lazy')
  await read('with the lazy chunk')
  await page.getByRole('button', { name: 'Change' }).click()
  await read('after a change of the props')
  await page.getByRole('button', { name: 'Open' }).click()
  await expect(page.getByText('Note with a gap')).toHaveCount(2)
  await waitForFiles(page, isCompiled ? 3 : 0)
  await read('after a chunk that only the browser renders')
  return steps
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
}

for (const name of SENT) {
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

test('the HTML has no static style of the file it links where the server calls leaveOut, and has them where it does not', async ({
  page,
}) => {
  const left = await readSentClasses(page, `${COMPILED}prerendered`)
  const whole = await readSentClasses(page, `${COMPILED}server`)
  expect(left.linked).toContainEqual(expect.stringMatching(/^\.umber-button-root-/))
  expect(whole.linked).toEqual(left.linked)
  expect(whole.sent).toEqual(expect.arrayContaining(left.linked))
  expect(left.sent).toEqual(whole.sent.filter((className) => !left.linked.includes(className)))
  expect(left.sent, 'the base of the lazy chunk, whose file is not linked').toContainEqual(
    expect.stringMatching(/^\.umber-card-root-/)
  )
})

test('the base classes come from the files, and the props classes are written by the run time', async ({
  page,
}) => {
  for (const name of PAGES) {
    await page.goto(COMPILED + name)
    await waitForMark(page, 'lazy')
    const { files, adopted } = await readRuleNames(page)
    expect(files, 'the file of the page and that of the lazy chunk').toHaveLength(2)
    expect(adopted.length).toBeGreaterThan(0)
    expect(
      adopted.filter((rule) => files.flat().includes(rule)),
      'no rule of a file is in an adopted sheet'
    ).toEqual([])
    // A component that a template of the lazy chunk uses has the class of the CSS file of that chunk.
    const { className } = await page
      .getByText('Card with props')
      .evaluate((element) => ({ className: element.className }))
    const [base, props] = className.split(' ')
    const holding = files.filter((rules) => rules.includes(`.${base}`))
    expect(holding, 'one file holds the base of the lazy component').toHaveLength(1)
    expect(
      holding[0].filter((rule) => rule.startsWith('.umber-variant-button-')),
      'it is not the file of the page'
    ).toEqual([])
    expect(adopted).toContain(`.${props}`)
    await page.goto(PLAIN + name)
    await waitForMark(page, 'lazy')
    const plain = await readRuleNames(page)
    expect([plain.files, plain.adopted]).toEqual([[], []])
  }
})

test('a component made in <script setup> has its styles, written by the run time', async ({
  page,
}) => {
  for (const name of PAGES) {
    await page.goto(COMPILED + name)
    await waitForMark(page, 'lazy')
    const label = page.getByText('Local', { exact: true })
    await expect(label).toHaveCSS('text-transform', 'uppercase')
    await expect(label).toHaveCSS('color', 'rgb(27, 95, 209)')
    await expect(label).toHaveCSS('padding-top', '4px')
    await page.getByRole('button', { name: 'Change' }).click()
    await expect(label).toHaveCSS('padding-top', '15px')
    const { files, adopted } = await readRuleNames(page)
    const listRules = (rules: string[]) => rules.filter((rule) => rule.startsWith('.umber-label-'))
    expect(listRules(files.flat()), 'no file has its rules').toEqual([])
    expect(listRules(adopted).length).toBeGreaterThan(0)
  }
})

for (const name of SENT) {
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

/** The page that the build at `base` renders, under a policy with a nonce, which a host writes into the HTML. */
async function openWithPolicy(browser: Browser, base: string) {
  const context = await browser.newContext()
  const page = await context.newPage()
  const { problems } = collectConsoleProblems(page)
  await page.route('**/server', async (route) => {
    const response = await route.fetch()
    const policy = createPolicy('abc').replace('style-src', "style-src 'self'")
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'content-security-policy': policy },
      body: injectNonce(await response.text(), 'abc'),
    })
  })
  await page.goto(`${base}server`)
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

test('the browser does not work out a compiled base again: it reads none of its styles', async ({
  page,
}) => {
  await page.goto(`${COMPILED}browser`)
  await waitForMark(page, 'lazy')
  expect(
    await page.evaluate(() => (window as unknown as { reads: { count: number } }).reads.count)
  ).toBe(0)
})
