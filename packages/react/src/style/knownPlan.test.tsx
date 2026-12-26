import { cleanup, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { type Cache, createCache, type StyleInput } from '@umber-style/core'
import {
  createPlanStamp,
  isStyledTag,
  markCompiled,
  readPlanBase,
  readStyleArguments,
  readStyledDefinition,
  splitLeading,
  withKnownPlan,
} from '@umber-style/core/internal'
import { CacheProvider } from '../cache'
import { configure, getEngine, keyframes, styled, StyleSheet, ThemeProvider } from '../index'
import { resetForTests } from '../testing'

const theme = { palette: { primary: 'teal' }, breakpoints: { md: '600px' } }

/** How often a style of a base was read. */
let reads = 0

/** What a build finds of `component`, given to it and to the cache as the code of the build does. */
function compile<C>(component: C): C {
  const engine = getEngine()
  const { cache, refs } = engine
  const baseOnly: Cache = { ...cache, cssWith: () => '', withStyleOptions: () => baseOnly }
  const { tag, options = {}, args } = readStyledDefinition(component)!
  const inherited = isStyledTag(tag) ? tag._styles : []
  const styler = engine
    .withCache(baseOnly)
    .createStyler(options, readStyleArguments(args), inherited as StyleInput[])
  const leading = styler.getClassName({})
  const { propsFrom: end } = splitLeading(styler.styles, {}, refs)
  const propsFrom = end < styler.styles.length ? end : undefined
  const { isThemed } = readPlanBase(styler.styles, propsFrom)
  const stamp = createPlanStamp(cache, isThemed ? () => refs : undefined) as string
  const classes = leading.split(' ')
  markCompiled(cache, classes)
  // The build made them, in another cache: this page has not.
  for (const name of classes) (cache.registered as Map<string, unknown>).delete(name)
  return withKnownPlan(component, { stamp, leading, propsFrom })
}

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
    styled('button', { name: 'Button' })<{ size?: number }>(
      ({ theme: given }) => {
        reads++
        const { palette, breakpoints } = given as unknown as typeof theme
        return {
          color: palette.primary,
          [`@media (min-width: ${breakpoints.md})` as '@media']: { top: 1 },
        }
      },
      { animation: `${fade} 1s` },
      ({ size }) => ({ padding: size })
    )
  )
  const Large = plan(
    styled(Title, { name: 'Large' })<{ size?: number }>(({ size }) => ({ top: size }))
  )
  const Wide = plan(styled(Button, { label: 'Wide' })({ width: 5 }))
  const Mapped = plan(
    styled('i', {
      target: 'own-target',
      shouldForwardProp: (prop: string) => prop !== 'tone',
      mapProps: ({ size, ...rest }: { size?: number }) => ({ ...rest, title: `size ${size}` }),
    })<{ size?: number; tone?: string }>({ margin: 1 }, ({ tone }) => ({ color: tone }))
  )
  const Entry = plan(styled('i')(sheet.card))
  const Parent = plan(styled('div', { name: 'Parent' })({ [`${Title} &` as '&']: { left: 1 } }))
  return { sheet, Title, Button, Large, Wide, Mapped, Entry, Parent }
}

type App = ReturnType<typeof define>

/** The markup of `draw`, with the plans of a build or without, and how often a base was read while it rendered. */
function show(isCompiled: boolean, draw: (app: App) => ReactNode, options: object = {}) {
  cleanup()
  resetForTests()
  configure({ prefix: 'app', serverTheme: theme, ...options } as never)
  const app = define(isCompiled ? compile : (component) => component)
  reads = 0
  const { container } = render(<ThemeProvider theme={{}}>{draw(app)}</ThemeProvider>)
  return { html: container.innerHTML, reads }
}

describe('a component with the plan of a build renders as one without', () => {
  const CASES: Record<string, (app: App) => ReactNode> = {
    'alone, and with the props of its functions': ({ Title, Button }) => [
      <Title key="1" />,
      <Button key="2" />,
      <Button key="3" size={4} />,
    ],
    'with another element in as': ({ Title, Button }) => [
      <Title key="1" as="h2" />,
      <Button key="2" as="a" size={1} />,
    ],
    'with objects and entries in style, and a class of its own': ({ sheet, Button }) => [
      <Button key="1" style={{ top: 3 }} />,
      <Button key="2" style={sheet.wide} />,
      <Button key="3" style={[sheet.wide, { top: 3 }]} className="mine" size={2} />,
    ],
    'over a compiled component, with its own styles or props alone': ({ Wide, Large }) => [
      <Wide key="1" size={3} />,
      <Large key="2" size={3} />,
    ],
    'with a filter of props, a target and mapProps': ({ Mapped }) => <Mapped size={3} tone="red" />,
    'made of an entry of a sheet, and as a selector': ({ Entry, Parent }) => (
      <Parent>
        <Entry />
      </Parent>
    ),
  }

  it.each(Object.entries(CASES))('%s', (_name, draw) => {
    for (const options of [{}, { suffix: '-x' }, { hasLabels: false }, { hasInputMemo: true }]) {
      const plain = show(false, draw, options)
      const compiled = show(true, draw, options)
      expect(compiled.html).toBe(plain.html)
      expect(compiled.html).toContain('class="')
      expect(compiled.reads).toBe(0)
    }
  })

  it('when its class is given to another component, whose styles it is merged with', () => {
    const draw = ({ Title, Button }: App) => <Button className={String(Title).slice(1)} />
    const plain = show(false, draw)
    const compiled = show(true, draw)
    expect(compiled.html).toBe(plain.html)
    expect(compiled.reads).toBe(1)
  })

  it('under a nested theme: with the plan for other tokens, with its own class for another breakpoint', () => {
    const under =
      (nested: object) =>
      ({ Button }: App) => (
        <ThemeProvider theme={nested as never}>
          <Button />
        </ThemeProvider>
      )
    const red = under({ palette: { primary: 'red' } })
    expect(show(true, red).html).toBe(show(false, red).html)
    expect(show(true, red).reads).toBe(0)
    const narrow = under({ breakpoints: { md: '300px' } })
    const plain = show(false, narrow)
    expect(show(true, narrow)).toEqual(plain)
    expect(plain.reads).toBe(1)
    expect(plain.html).not.toContain(/app-button-root-\w+/.exec(show(true, red).html)?.[0])
  })

  it('in the cache of a provider, where its base is written', () => {
    const cache = createCache({ prefix: 'app' })
    const draw = ({ Title }: App) => (
      <CacheProvider value={cache}>
        <Title />
      </CacheProvider>
    )
    const compiled = show(true, draw)
    const [, className] = /class="([^"]+)"/.exec(compiled.html) ?? []
    expect(cache.getRules(className).join('')).toContain('color:red')
    expect(compiled.html).toBe(show(false, draw).html)
  })
})
