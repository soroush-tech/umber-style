// The fixture apps the end-to-end suite runs against: one Playwright project and one web server each.

export interface FixtureConfig {
  /** The folder under fixtures/ and the name of the Playwright project. */
  name: string
  port: number
  /** The pnpm filter of the workspace package. */
  filter: string
  /** The URL of each page. */
  routes: { home: string; catalog: string; settings: string }
  /** The HTML a request gets already holds the page (prerendered or server rendered), so it works without script. */
  hasHtml: boolean
  /** The app moves between pages in the browser without a document load. */
  hasClientNavigation: boolean
  /** Whether the style is extracted from a long-lived server process that renders more than one page. */
  sharesProcess: boolean
  /** The scenarios to run, by letter. */
  scenarios: readonly string[]
  /** Scenarios that are expected to fail today, each with the reason. A scenario that passes anyway fails the run. */
  known: Readonly<Record<string, string>>
  /** The spec file that only this fixture runs, besides the shared ones. */
  only?: string
  /** The port of the development server, for the fixtures that the development tier runs. */
  devPort?: number
  /** The fixture runs only its own specs (`only`, and `devSpecs` in the development tier), not the shared ones: it is not the shared app. */
  isolated?: boolean
  /** The specs of the development tier that an isolated fixture runs. */
  devSpecs?: string
}

const routes = { home: '/', catalog: '/catalog', settings: '/settings' }

/**
 * Under partial prerendering (`cacheComponents`) Next.js keeps the page that a client-side navigation
 * leaves mounted, hidden by React's `Activity`, so the document holds the page left and the page reached.
 */
const KNOWN_HIDDEN_PAGE =
  'KNOWN: under partial prerendering (cacheComponents) Next.js keeps the page left in a client-side navigation in the document, hidden by an Activity, so the app root of a page reached by a navigation holds the elements of the page left too, which the comparison with a direct load reads'

/** A `Global` keeps its rules in an insertion effect, which React does not clean up in a hidden `Activity`. */
const KNOWN_HIDDEN_GLOBAL =
  'KNOWN: under partial prerendering (cacheComponents) the page left in a client-side navigation is hidden by an Activity and not unmounted; React does not clean up the insertion effect of its Global while it is hidden, so its global rule stays on the page reached'

/** The pairs of pages of scenario C, as `C:<target>:<from>`. */
const C_PAIRS = ['home', 'catalog', 'settings'].flatMap((target) =>
  ['home', 'catalog', 'settings']
    .filter((from) => from !== target)
    .map((from) => `C:${target}:${from}`)
)

export const fixtures: readonly FixtureConfig[] = [
  {
    name: 'vike-ssg',
    port: 4101,
    filter: '@umber-fixtures/vike-ssg',
    routes,
    hasHtml: true,
    hasClientNavigation: true,
    sharesProcess: true,
    scenarios: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'],
    known: {},
    only: 'vike-ssg*.spec.ts',
    devPort: 4201,
  },
  {
    name: 'next-app',
    port: 4102,
    filter: '@umber-fixtures/next-app',
    routes,
    hasHtml: true,
    hasClientNavigation: true,
    sharesProcess: false,
    scenarios: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'],
    only: 'next-app*.spec.ts',
    known: {},
    devPort: 4202,
  },
  {
    name: 'next-ppr',
    port: 4106,
    filter: '@umber-fixtures/next-ppr',
    routes,
    hasHtml: true,
    hasClientNavigation: true,
    sharesProcess: false,
    scenarios: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'],
    only: 'next-ppr*.spec.ts',
    known: {
      B: KNOWN_HIDDEN_PAGE,
      ...Object.fromEntries(C_PAIRS.map((key) => [key, KNOWN_HIDDEN_PAGE])),
      'M:promo:left': KNOWN_HIDDEN_GLOBAL,
      'M:promo:reached': KNOWN_HIDDEN_GLOBAL,
    },
    devPort: 4206,
  },
  {
    // An App Router app of its own: the whole app has one configuration, made at the top of its entries
    // (`instrumentation.ts`, `instrumentation-client.ts`, the root layouts), so its routes are not the
    // shared app and it runs its own specs only (docs/testing.md).
    name: 'next-config',
    port: 4107,
    filter: '@umber-fixtures/next-config',
    routes: { home: '/above', catalog: '/above/dynamic', settings: '/below' },
    hasHtml: true,
    hasClientNavigation: false,
    sharesProcess: false,
    scenarios: [],
    known: {},
    only: 'next-config*.spec.ts',
    isolated: true,
    devPort: 4207,
    devSpecs: 'config.spec.ts',
  },
  {
    // An App Router app of its own, configured with the plugin of right to left (`configure({ plugins:
    // [rtl()] })`) and rendered under `<html dir="rtl">`: the whole app writes both directions, so its
    // routes are not the shared app and it runs its own specs only.
    name: 'next-rtl',
    port: 4108,
    filter: '@umber-fixtures/next-rtl',
    routes: { home: '/', catalog: '/dynamic', settings: '/' },
    hasHtml: true,
    hasClientNavigation: false,
    sharesProcess: false,
    scenarios: [],
    known: {},
    only: 'next-rtl*.spec.ts',
    isolated: true,
    devPort: 4208,
    devSpecs: 'rtl.spec.ts',
  },
  {
    name: 'next-pages',
    port: 4103,
    filter: '@umber-fixtures/next-pages',
    routes,
    hasHtml: true,
    hasClientNavigation: true,
    sharesProcess: true,
    scenarios: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'],
    known: {},
  },
  {
    name: 'spa',
    port: 4104,
    filter: '@umber-fixtures/spa',
    routes,
    hasHtml: false,
    hasClientNavigation: true,
    sharesProcess: false,
    scenarios: ['A', 'B', 'C', 'D', 'G', 'H', 'J', 'K', 'L', 'M', 'N'],
    known: {},
    only: 'spa.spec.ts',
    devPort: 4204,
  },
  {
    // An app of its own, built twice from one source: with the plugin of `@umber-style/vite-react` at `/`,
    // and without it at `/plain/`. Its specs compare the two builds, so it runs those only.
    name: 'spa-compiled',
    port: 4109,
    filter: '@umber-fixtures/spa-compiled',
    routes: { home: '/#home', catalog: '/#lazy', settings: '/plain/#home' },
    hasHtml: false,
    hasClientNavigation: true,
    sharesProcess: false,
    scenarios: [],
    known: {},
    only: 'spa-compiled*.spec.ts',
    isolated: true,
  },
  {
    // The same for pages that have their HTML, one prerendered and one streamed. The build without the plugin
    // is on the next port.
    name: 'ssr-compiled',
    port: 4110,
    filter: '@umber-fixtures/ssr-compiled',
    routes: { home: '/prerendered', catalog: '/streamed', settings: '/prerendered' },
    hasHtml: true,
    hasClientNavigation: false,
    sharesProcess: true,
    scenarios: [],
    known: {},
    only: 'ssr-compiled*.spec.ts',
    isolated: true,
  },
  {
    // The same for the plugin of `@umber-style/vite-vue`: one Vue app as a browser-only page, a prerendered
    // page and a server-rendered page. The build without the plugin is on the next port.
    name: 'vue-compiled',
    port: 4112,
    filter: '@umber-fixtures/vue-compiled',
    routes: { home: '/prerendered', catalog: '/server', settings: '/browser' },
    hasHtml: true,
    hasClientNavigation: false,
    sharesProcess: true,
    scenarios: [],
    known: {},
    only: 'vue-compiled*.spec.ts',
    isolated: true,
  },
  {
    // The same for `@umber-style/turbopack-next`: one Next.js App Router app built with `withUmber` and
    // without it (on the next port), a second pair with partial prerendering and a third as a static export.
    name: 'next-compiled',
    port: 4114,
    filter: '@umber-fixtures/next-compiled',
    routes: { home: '/', catalog: '/other', settings: '/csp' },
    hasHtml: true,
    hasClientNavigation: true,
    sharesProcess: true,
    scenarios: [],
    known: {},
    only: 'next-compiled*.spec.ts',
    isolated: true,
  },
  {
    // A Nuxt app that connects the Vue binding by hand, with `umber()`: its own pages, so it runs its own
    // specs only (docs/testing.md).
    name: 'nuxt-app',
    port: 4120,
    filter: '@umber-fixtures/nuxt-app',
    routes: { home: '/', catalog: '/about', settings: '/static' },
    hasHtml: true,
    hasClientNavigation: true,
    sharesProcess: true,
    scenarios: [],
    known: {
      streamed:
        'KNOWN: Nuxt sends the head of a streamed page before the app renders, and the Vue binding has no styles for each part of a stream, so the first HTML of a streamed page has no style element of the engine',
    },
    only: 'nuxt-app*.spec.ts',
    isolated: true,
  },
  {
    name: 'vue-ssr',
    port: 4105,
    filter: '@umber-fixtures/vue-ssr',
    routes,
    hasHtml: true,
    hasClientNavigation: true,
    sharesProcess: true,
    scenarios: ['A', 'B', 'C', 'D', 'F', 'H', 'I', 'J', 'K', 'L', 'M'],
    known: {},
    only: 'vue-ssr*.spec.ts',
  },
]

export const fixtureByName = (name: string): FixtureConfig => {
  const found = fixtures.find((fixture) => fixture.name === name)
  if (!found) throw new Error(`No fixture named ${name}`)
  return found
}
