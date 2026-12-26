// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import {
  CacheProvider,
  configure,
  keyframes,
  styled,
  StyleSheet,
  ThemeProvider,
} from '@umber-style/vue'
import { resetForTests } from '@umber-style/vue/testing'
import { createApp, h, type VNode } from 'vue'
import { createCompile } from '../../compiler/src/vitest.plan'
import { compiled } from './runtime'

const theme = { palette: { primary: 'teal' }, breakpoints: { md: '600px' } }

/** How often a style of a base was read. */
let reads = 0

/** The components of one app, defined anew for each configuration; `plan` stands around each, as in the code of a build. */
function define(plan: <C>(component: C) => C) {
  const sheet = StyleSheet.create({ card: { padding: 3 }, wide: { width: 9 } })
  const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
  const Title = plan(
    styled('h1', { name: 'Title' })({
      get color() {
        reads++
        return 'red'
      },
      '&:hover': { color: 'blue' },
    })
  )
  const Button = plan(
    styled('button', { name: 'Button' })(
      ({ theme: given }) => {
        reads++
        const { palette, breakpoints } = given as unknown as typeof theme
        return {
          color: palette.primary,
          [`@media (min-width: ${breakpoints.md})` as '@media']: { top: 1 },
        }
      },
      { animation: `${fade} 1s` },
      ({ size }) => ({ padding: size as number })
    )
  )
  const Large = plan(styled(Title, { name: 'Large' })(({ size }) => ({ top: size as number })))
  const Wide = plan(styled(Button, { label: 'Wide' })({ width: 5 }))
  const Mapped = plan(
    styled('i', {
      target: 'own-target',
      shouldForwardProp: (prop: string) => prop !== 'tone',
      mapProps: ({ size, ...rest }: Record<string, unknown>) => ({
        ...rest,
        title: `size ${size}`,
      }),
    })({ margin: 1 }, ({ tone }) => ({ color: tone as string }))
  )
  const Entry = plan(styled('i')(sheet.card))
  const Parent = plan(styled('div', { name: 'Parent' })({ [`${Title} &` as '&']: { left: 1 } }))
  return { sheet, Title, Button, Large, Wide, Mapped, Entry, Parent }
}

type App = ReturnType<typeof define>

const hosts: (() => void)[] = []

/** The markup of `draw`, with the plans of a build or without, and how often a base was read while it rendered. */
function show(isCompiled: boolean, draw: (app: App) => VNode | VNode[], options: object = {}) {
  hosts.splice(0).forEach((unmount) => unmount())
  resetForTests()
  const all = { prefix: 'app', serverTheme: theme, plugins: [compiled()], ...options }
  configure(all as never)
  const app = define(isCompiled ? createCompile(all) : (component) => component)
  reads = 0
  const host = document.createElement('div')
  const mounted = createApp({ render: () => h(ThemeProvider, { theme: {} }, () => draw(app)) })
  mounted.mount(host)
  hosts.push(() => mounted.unmount())
  return { html: host.innerHTML, reads }
}

const CASES: Record<string, (app: App) => VNode | VNode[]> = {
  'alone, and with the props of its functions': ({ Title, Button }) => [
    h(Title),
    h(Button),
    h(Button, { size: 4 }),
  ],
  'with another element in as': ({ Title, Button }) => [
    h(Title, { as: 'h2' }),
    h(Button, { as: 'a', size: 1 }),
  ],
  'with objects and entries in style, and a class of its own': ({ sheet, Button }) => [
    h(Button, { style: { top: 3 } }),
    h(Button, { style: sheet.wide }),
    h(Button, { style: [sheet.wide, { top: 3 }], class: 'mine', size: 2 }),
  ],
  'over a compiled component, with its own styles or props alone': ({ Wide, Large }) => [
    h(Wide, { size: 3 }),
    h(Large, { size: 3 }),
  ],
  'with a filter of props, a target and mapProps': ({ Mapped }) =>
    h(Mapped, { size: 3, tone: 'red' }),
  'made of an entry of a sheet, and as a selector': ({ Entry, Parent }) =>
    h(Parent, null, () => h(Entry)),
}

const OPTIONS = [{}, { suffix: '-x' }, { hasLabels: false }, { hasInputMemo: true }]

describe('a component with the plan of a build renders as one without', () => {
  it.each(Object.entries(CASES))('%s', (_name, draw) => {
    for (const options of OPTIONS) {
      const plain = show(false, draw, options)
      const planned = show(true, draw, options)
      expect(planned.html).toBe(plain.html)
      expect(planned.html).toContain('class="')
    }
  })

  it('reads none of the styles of a compiled base', () => {
    expect(show(true, CASES['alone, and with the props of its functions']).reads).toBe(0)
  })

  it('when its class is given to another component, whose styles it is merged with', () => {
    const draw = ({ Title, Button }: App) => h(Button, { class: String(Title).slice(1) })
    const plain = show(false, draw)
    expect(show(true, draw).html).toBe(plain.html)
  })

  it('under a nested theme, for other tokens and for another breakpoint', () => {
    for (const nested of [{ palette: { primary: 'red' } }, { breakpoints: { md: '300px' } }]) {
      const draw = ({ Button }: App) =>
        h(ThemeProvider, { theme: nested as never }, () => h(Button))
      const plain = show(false, draw)
      expect(show(true, draw).html).toBe(plain.html)
    }
  })

  it('in the cache of a provider, where its base is written', () => {
    const cache = createCache({ prefix: 'app' })
    const draw = ({ Title }: App) => h(CacheProvider, { value: cache }, () => h(Title))
    const planned = show(true, draw)
    const [, className] = /class="([^"]+)"/.exec(planned.html) ?? []
    expect(cache.getRules(className).join('')).toContain('color:red')
    expect(planned.html).toBe(show(false, draw).html)
  })
})
