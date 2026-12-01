import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { waitForHydrated } from './navigation'

// The scenario of the configuration made once at the top of an app: `configure` runs in a `setup` module
// that the entries of the app call before anything renders (Next.js: `instrumentation.ts`,
// `instrumentation-client.ts` and the root layouts; Vike: `+onCreateGlobalContext.ts`). The pages define
// styled components, read the theme with and without a provider, and have a part of the theme with the mode
// asIs. Both tiers run it, from `tests/next-config.spec.ts`, `tests/vike-ssg.config.spec.ts` and
// `dev-tests/config.spec.ts`.

const here = dirname(fileURLToPath(import.meta.url))

/** One page of a configuration fixture. */
export interface ConfigRoute {
  /** The URL of the page. */
  path: string
  /** What the page is, in the title of its test. */
  title: string
  /** The test ids of the elements that print the `breakpoints` of the theme they read. */
  probes: readonly string[]
  /** The file that a production build writes for the page when it prerenders it, from the folder of the fixture; none when the page is rendered for each request. */
  built?: string
  /** Whether the page is prerendered at build time. */
  isStatic: boolean
}

/** The probes of the App Router fixture: a server component, a client component below the provider, a client component with none. */
const NEXT_PROBES = ['cfg-server-theme', 'cfg-client-theme', 'cfg-client-bare'] as const

/** The routes of `fixtures/next-config`: the two orders of the client component and the provider, each static and dynamic. */
export const NEXT_CONFIG_ROUTES: readonly ConfigRoute[] = [
  {
    path: '/above',
    title: 'a prerendered page, the client component above the provider of the server build',
    probes: NEXT_PROBES,
    built: '.next/server/app/above.html',
    isStatic: true,
  },
  {
    path: '/above/dynamic',
    title: 'a dynamic page, the client component above the provider of the server build',
    probes: NEXT_PROBES,
    isStatic: false,
  },
  {
    path: '/below',
    title: 'a prerendered page, the client component below the provider of the server build',
    probes: NEXT_PROBES,
    built: '.next/server/app/below.html',
    isStatic: true,
  },
  {
    path: '/below/dynamic',
    title: 'a dynamic page, the client component below the provider of the server build',
    probes: NEXT_PROBES,
    isStatic: false,
  },
]

/** The page of `fixtures/vike-ssg` that uses the default style: prerendered by the build, rendered on demand by the development server. */
export const VIKE_CONFIG_ROUTE: ConfigRoute = {
  path: '/config',
  title: 'a page that Vike prerenders, or renders on demand in development',
  probes: ['cfg-client-theme', 'cfg-client-bare'],
  built: 'dist/client/config/index.html',
  isStatic: true,
}

/** The test ids of the elements of the page that carry a class of the engine. */
const TEST_IDS = ['cfg-card', 'cfg-note', 'cfg-badge'] as const

/** The theme that every probe prints: the breakpoints of the theme, which have the mode asIs. */
const PROBE_TEXT = '{&quot;md&quot;:&quot;840px&quot;}'

/** What a scenario needs besides the page. */
export interface ConfigTools {
  /** Requests that do not go through a page: the HTML as the server sends it. */
  request: APIRequestContext
  /** The port of the server that the tier runs. */
  port: number
  /** The folder of the fixture, to read what its production build wrote; none in the development tier. */
  fixtureDir?: string
}

/** The folder of a fixture, from the end-to-end package. */
export function readFixtureDir(name: string): string {
  return join(here, '..', '..', 'fixtures', name)
}

/** The `class` of the element of `html` with `testId`, as the server sent it. */
export function readSentClass(html: string, testId: string): string {
  const tag = new RegExp(`<[^>]*data-testid="${testId}"[^>]*>`).exec(html)?.[0] ?? ''
  const found = /class="([^"]*)"/.exec(tag)
  expect(found, `the element ${testId} in the first HTML`).not.toBeNull()
  return (found as RegExpExecArray)[1]
}

/** The text of every style element of `html`, joined. */
export function readSentCss(html: string): string {
  return [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]).join('\n')
}

/** The declarations of a variable of the prefix `cfg` in `css`, with the white space left out, sorted, once each. */
export function readDeclarations(css: string): string[] {
  const found = css.match(/--cfg-[\w-]+\s*:\s*[^;}]+/g) ?? []
  return [...new Set(found.map((declaration) => declaration.replace(/\s+/g, '')))].sort()
}

/** The text of every style element of the document and the rules the browser holds, joined. */
async function readLiveCss(page: Page): Promise<string> {
  return page.evaluate(() =>
    [...document.querySelectorAll('style')]
      .flatMap((element) => [
        element.textContent ?? '',
        ...[...(element.sheet?.cssRules ?? [])].map((rule) => rule.cssText),
      ])
      .join('\n')
  )
}

/** How many rules of the document are a theme rule of the prefix `cfg`: `:root` with the variables of the theme. */
async function countRootRules(page: Page): Promise<number> {
  return page.evaluate(() => {
    let count = 0
    const visit = (list: CSSRuleList) => {
      for (const rule of list) {
        if (rule instanceof CSSStyleRule) {
          if (
            rule.selectorText.includes(':root') &&
            rule.cssText.includes('--cfg-palette-primary')
          ) {
            count += 1
          }
        } else if ('cssRules' in rule) {
          visit((rule as CSSGroupingRule).cssRules)
        }
      }
    }
    for (const element of document.querySelectorAll('style')) {
      if (element.sheet) visit(element.sheet.cssRules)
    }
    return count
  })
}

/**
 * What the production build wrote for the route: the file is there for a prerendered page and not for a
 * page that is rendered for each request, and for a prerendered page the HTML the server sent is the one
 * that was written at build time, class for class.
 */
export function expectBuilt(route: ConfigRoute, tools: ConfigTools, html: string): void {
  if (tools.fixtureDir === undefined) return
  if (route.built === undefined) {
    const prerendered = join(tools.fixtureDir, '.next/server/app', `${route.path.slice(1)}.html`)
    expect(existsSync(prerendered), `${route.path} is rendered for each request`).toBe(false)
    return
  }
  const file = join(tools.fixtureDir, route.built)
  expect(existsSync(file), `${route.path} was prerendered at build time (${route.built})`).toBe(
    true
  )
  const written = readFileSync(file, 'utf8')
  for (const testId of TEST_IDS) {
    expect(readSentClass(html, testId), `the class of ${testId} written at build time`).toBe(
      readSentClass(written, testId)
    )
  }
}

/**
 * The page was rendered with the default style configured at the top of the app, by the server and by the
 * browser: the first HTML has the prefix and the theme that `configure` gave, a component with no provider
 * reads `serverTheme`, the asIs part has its real value and no variable, and the hydrated page has the
 * classes and the declarations of the first HTML, with no console error.
 */
export async function runConfigScenario(
  page: Page,
  tools: ConfigTools,
  route: ConfigRoute
): Promise<void> {
  const response = await tools.request.get(`http://localhost:${tools.port}${route.path}`)
  expect(response.status(), `the status of ${route.path}`).toBe(200)
  const html = await response.text()
  const sentCss = readSentCss(html)
  expectBuilt(route, tools, html)

  // The first HTML: the prefix of configure, the root theme that declares the tokens but not the asIs part,
  // which the client badge's rule has as its real value.
  expect(sentCss).toContain('--cfg-palette-primary:#1b5fd1')
  // One theme, one root rule: the provider's theme and the configured base are one, though the two bundles
  // of a Next.js app each hold a copy of the theme module.
  expect(
    sentCss.match(/:where\(:root\)\s*\{[^}]*--cfg-palette-primary/g),
    'the root rules of the first HTML'
  ).toHaveLength(1)
  expect(sentCss).not.toContain('--cfg-breakpoints')
  expect(sentCss).toMatch(/width:840px/)
  for (const probe of route.probes) {
    expect(html).toContain(`<code data-testid="${probe}">${PROBE_TEXT}</code>`)
  }
  expect(readSentClass(html, 'cfg-card')).toContain('cfg-card')
  expect(readSentClass(html, 'cfg-badge')).toMatch(/^cfg-/)

  await page.goto(route.path)
  await page.getByTestId('cfg-card').waitFor()
  await waitForHydrated(page)

  // The hydrated page keeps the classes the server sent, and writes no variable for the asIs part.
  for (const testId of TEST_IDS) {
    const classes = await page.getByTestId(testId).getAttribute('class')
    expect(classes, `the class of ${testId} after hydration`).toBe(readSentClass(html, testId))
  }
  expect(await countRootRules(page), 'the root rules of the hydrated page').toBe(1)
  const live = await readLiveCss(page)
  expect(live).not.toContain('--cfg-breakpoints')
  // The declarations of the prefix are the same in the first HTML and in the browser.
  const sentDeclarations = readDeclarations(sentCss)
  expect(sentDeclarations.length, 'the declarations of the first HTML').toBeGreaterThan(0)
  expect(readDeclarations(live), 'the declarations after hydration').toEqual(sentDeclarations)
  const read = await page.evaluate((probes) => {
    const root = getComputedStyle(document.documentElement)
    const card = getComputedStyle(document.querySelector('[data-testid="cfg-card"]') as Element)
    const badge = getComputedStyle(document.querySelector('[data-testid="cfg-badge"]') as Element)
    return {
      primary: root.getPropertyValue('--cfg-palette-primary').trim(),
      breakpoint: root.getPropertyValue('--cfg-breakpoints-md').trim(),
      cardColor: card.color,
      badgeWidth: badge.width,
      probes: probes.map(
        (probe) => document.querySelector(`[data-testid="${probe}"]`)?.textContent
      ),
    }
  }, route.probes)
  expect(read).toEqual({
    primary: '#1b5fd1',
    breakpoint: '',
    cardColor: 'rgb(27, 95, 209)',
    badgeWidth: '840px',
    probes: route.probes.map(() => '{"md":"840px"}'),
  })
}
