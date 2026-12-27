import type { Browser, Page } from '@playwright/test'
import {
  listDifferences,
  readRuleNames,
  readSentClasses,
  readStates,
  type Steps,
  waitForMark,
} from '../helpers/builds'
import { collectConsoleProblems, expect, test } from '../helpers/test'

// One Next.js App Router app built with `withUmber` of `@umber-style/turbopack-next` and without it (on a port
// of its own), a second such pair with partial prerendering and a third as a static export. See fixtures/next-compiled/builds.mjs.

interface Pair {
  readonly compiled: string
  readonly plain: string
  readonly paths: readonly string[]
  /** The pages that are walked through in the browser, each with the link that leaves it. */
  readonly walks: readonly { path: string; link?: 'To other' | 'To home' }[]
}

const FULL: Pair = {
  compiled: 'http://localhost:4114',
  plain: 'http://localhost:4115',
  paths: ['/', '/other', '/csp', '/csp/other', '/edge', '/collide'],
  walks: [
    { path: '/', link: 'To other' },
    { path: '/other', link: 'To home' },
    { path: '/csp', link: 'To other' },
    { path: '/csp/other', link: 'To home' },
    { path: '/edge', link: 'To home' },
    { path: '/collide' },
  ],
}

const PPR: Pair = {
  compiled: 'http://localhost:4116',
  plain: 'http://localhost:4117',
  paths: ['/', '/other', '/ppr'],
  walks: [{ path: '/', link: 'To other' }, { path: '/ppr' }],
}

const EXPORT: Pair = {
  compiled: 'http://localhost:4118',
  plain: 'http://localhost:4119',
  paths: ['/', '/other'],
  walks: [
    { path: '/', link: 'To other' },
    { path: '/other', link: 'To home' },
  ],
}

/**
 * Waits for what the server renders after the prerendered part of `/ppr`. It arrives hidden, and a script
 * shows it a moment later: with scripts off it stays hidden.
 */
async function waitForLate(page: Page, path: string, { hasScripts }: { hasScripts: boolean }) {
  if (path !== '/ppr') return
  const late = page.getByText('Late button')
  await (hasScripts ? expect(late).toBeVisible() : expect(late).toBeAttached())
}

/** The styles of the pages of `base` as sent, with scripts off. */
async function readStill(browser: Browser, base: string, paths: readonly string[]) {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  const { problems } = collectConsoleProblems(page)
  const steps: Steps = {}
  for (const path of paths) {
    await page.goto(base + path)
    await waitForLate(page, path, { hasScripts: false })
    steps[`scripts off ${path}`] = await readStates(page)
    await page.mouse.move(0, 0)
  }
  expect(problems, `scripts off, ${base}`).toEqual([])
  await context.close()
  return steps
}

/** The styles of each page of `pair` at `base`, hydrated, after a change of the props and after a navigation. */
async function walkPages(page: Page, base: string, { walks }: Pair): Promise<Steps> {
  const steps: Steps = {}
  const read = async (step: string) => {
    await page.mouse.move(0, 0)
    // With partial prerendering the page left in a navigation stays in the document, hidden.
    steps[step] = await readStates(page, 'main [data-hover]:visible')
    await page.mouse.move(0, 0)
  }
  const follow = async (link: 'To other' | 'To home') => {
    await page.getByRole('link', { name: link }).click()
    const back = link === 'To other' ? 'To home' : 'To other'
    await expect(page.getByRole('link', { name: back })).toBeVisible()
    return back
  }
  for (const { path, link } of walks) {
    await page.goto(base + path)
    await waitForMark(page, 'app')
    await waitForLate(page, path, { hasScripts: true })
    await read(`hydrated ${path}`)
    const change = page.getByRole('button', { name: 'Change' })
    if (await change.count()) {
      await change.click()
      await expect(page.getByText('Lazy text')).toHaveCount(2)
      await read(`changed ${path}`)
    }
    if (link === undefined) continue
    const back = await follow(link)
    await read(`navigated from ${path}`)
    // And back. The page under /edge links to another root layout, which has no link to it.
    if (path === '/edge') continue
    await follow(back)
    await read(`navigated back to ${path}`)
  }
  return steps
}

/** Expects each step of `compiled` to have the classes and the computed styles of `plain`. */
function expectSame(compiled: Steps, plain: Steps) {
  expect(Object.keys(compiled)).toEqual(Object.keys(plain))
  for (const [step, states] of Object.entries(plain)) {
    expect(compiled[step], step).toHaveLength(states.length)
    // A page with something to hover has a rule that the pointer turns on.
    const distinct = new Set(states.map((state) => JSON.stringify(state)))
    if (states.length > 1) expect(distinct.size, step).toBeGreaterThan(1)
    const differences = states.map((state, index) => listDifferences(state, compiled[step][index]))
    expect.soft(differences, step).toEqual(states.map(() => []))
  }
}

for (const [name, pair] of [
  ['the app', FULL],
  ['the app with partial prerendering', PPR],
  ['the static export', EXPORT],
] as const) {
  test(`${name} has the classes and computed styles of the build without the package with scripts off`, async ({
    browser,
  }) => {
    const plain = await readStill(browser, pair.plain, pair.paths)
    expectSame(await readStill(browser, pair.compiled, pair.paths), plain)
  })

  // The `test` of the helpers fails on a console problem, a refused style among them.
  test(`${name} has the classes and computed styles of the build without the package after hydration, a change and a navigation`, async ({
    page,
  }) => {
    test.slow()
    const plain = await walkPages(page, pair.plain, pair)
    expectSame(await walkPages(page, pair.compiled, pair), plain)
  })
}

/** The class of `Row`, which `/collide` renders from the component that is not compiled. */
async function readSharedClass(page: Page) {
  await page.goto(`${FULL.compiled}/collide`)
  return `.${await page.locator('main > div').getAttribute('class')}`
}

// The server of the pair with partial prerendering has no `/collide`, so no component of its process shares the
// class of a compiled one.
const SENT = [
  ...['/', '/other', '/csp', '/csp/other', '/edge'].map((path) => ({ pair: FULL, path })),
  ...['/', '/other'].map((path) => ({ pair: PPR, path })),
  ...['/', '/other'].map((path) => ({ pair: EXPORT, path })),
]

for (const { pair, path } of SENT) {
  test(`the HTML of ${pair.compiled}${path} has no rule of a base that a CSS file it links has`, async ({
    page,
  }) => {
    // Once the server of `pair` has rendered the component of `/collide`, its class is sent for the compiled
    // one too (docs/turbopack.md, Limits), and another worker may have asked for that page.
    const shared = pair === FULL ? await readSharedClass(page) : undefined
    const compiled = await readSentClasses(page, pair.compiled + path)
    const plain = await readSentClasses(page, pair.plain + path)
    expect(compiled.linked).toContainEqual(expect.stringMatching(/^\.umber-button-root-/))
    expect(plain.sent).toContainEqual(expect.stringMatching(/^\.umber-button-root-/))
    expect(
      compiled.sent.filter((name) => name !== shared && compiled.linked.includes(name))
    ).toEqual([])
  })
}

for (const [name, pair, path] of [
  ['prerendered', FULL, '/'],
  ['server-rendered', FULL, '/csp'],
  ['exported', EXPORT, '/'],
] as const) {
  test(`the ${name} page has the first color and width of its props in its HTML, and the browser changes them`, async ({
    browser,
    page,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const still = await context.newPage()
    for (const base of [pair.plain, pair.compiled]) {
      await still.goto(base + path)
      await page.goto(base + path)
      await waitForMark(page, 'app')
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

test('the bases of the components that stay at run time are in the HTML', async ({ page }) => {
  for (const path of ['/', '/csp']) {
    const { sent, linked } = await readSentClasses(page, FULL.compiled + path)
    for (const label of ['lazy-box', 'outside']) {
      const own = new RegExp(`^\\.umber-${label}-root-`)
      expect(sent, `${label} on ${path}`).toContainEqual(expect.stringMatching(own))
      expect(linked, `${label} on ${path}`).not.toContainEqual(expect.stringMatching(own))
    }
  }
})

test('a component beside a CSS module is compiled, and one whose style reads its class name has the real one', async ({
  page,
}) => {
  const { sent, linked } = await readSentClasses(page, `${FULL.compiled}/`)
  await page.goto(`${FULL.compiled}/`)
  const framed = /^\.umber-framed-root-/
  expect(linked).toContainEqual(expect.stringMatching(framed))
  expect(sent).not.toContainEqual(expect.stringMatching(framed))
  await expect(page.getByText('text inside')).toHaveCSS('color', 'rgb(128, 0, 128)')
  await expect(page.getByText('Framed with')).toHaveCSS('border-top-style', 'solid')
})

test('a component that is not compiled keeps its rule in the HTML, also with the class of a compiled one', async ({
  page,
}) => {
  const shared = await readSharedClass(page)
  // The server process has loaded the compiled `Row` before it renders the other one again.
  const compiled = await readSentClasses(page, `${FULL.compiled}/csp/other`)
  expect(compiled.linked).toContain(shared)
  const loose = await readSentClasses(page, `${FULL.compiled}/collide`)
  expect(loose.sent).toContain(shared)
  expect(loose.linked).not.toContain(shared)
  // With no component of that class that is not compiled in the process, the compiled one sends no rule.
  const alone = await readSentClasses(page, `${PPR.compiled}/other`)
  expect(alone.linked).toContain(shared)
  expect(alone.sent).not.toContain(shared)
})
