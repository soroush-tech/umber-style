import { createApp, defineComponent, h, type Component } from 'vue'
import { createCache, createMemorySheet, px } from '@umber-style/core'
import {
  readStyledDefinition,
  readThemedSource,
  type StyledDefinition,
} from '@umber-style/core/internal'
import { createDefaultStyle } from './defaultStyle'
import { createStyle } from './createStyle'
import { resetForTests } from './testing'

// The size is typed as the number that defaultStyle.test.ts registers for `Theme`, and written with px() so that no bare number is warned about.
const light = { palette: { primary: '#0000ff' }, space: { small: px(4) as unknown as number } }
const other = { palette: { primary: '#ff0000' }, space: { small: px(8) as unknown as number } }

type AppTheme = typeof light

declare module '@umber-style/core' {
  interface Theme extends AppTheme {}
}

/** The options of a default style over a memory sheet. */
function options(prefix: string) {
  const sheet = createMemorySheet()
  return {
    sheet,
    cache: createCache({ hasLayers: false, hasPruning: false, prefix, sheet }),
    prefix,
  }
}

function mount(component: Component) {
  const element = document.createElement('div')
  createApp(component).mount(element)
  return element
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('a module that defines before configure, in Vue', () => {
  it('defines components, sheets, css, keyframes, global styles and selectors, then configures and renders', () => {
    const style = createDefaultStyle()
    const Card = style.styled('div', { target: 'card' })`
      color: red;
    `
    const Dynamic = style.styled('p', { name: 'Dynamic' })(({ theme }) => ({
      color: theme.palette.primary,
    }))
    const Shorthand = style.styled.span({ margin: 0 })
    const Wrapper = style.styled(Card)({ padding: 4 })
    const Inside = style.styled.em({ [`${Card}:hover &`]: { color: 'blue' } })
    const themed = style.StyleSheet.create((theme) => ({ box: { color: theme.palette.primary } }))
    const objects = style.StyleSheet.create({ box: { margin: 1 } })
    const Handled = style.styled('strong')({ margin: 2 })
    const entry = style.css({ padding: 8 })
    const fade = style.keyframes({ from: { opacity: 0 } }, { label: 'fade' })
    const reset = style.globalStyles({ body: { animation: `${fade} 1s` } })
    expect(readThemedSource(themed.box)?.key).toBe('box')
    expect(Object.keys(objects)).toEqual(['box'])
    expect((Card as unknown as { inheritAttrs: boolean }).inheritAttrs).toBe(false)

    // None of it bound the default style: configure still takes its options.
    const { sheet, ...settings } = options('late')
    style.configure({ ...settings, serverTheme: light })

    const element = mount(() => [
      h(Card),
      h(Dynamic),
      h(Shorthand),
      h(Wrapper),
      h(Inside),
      h(Handled, { style: [themed.box, entry] }),
      h(style.Global, { styles: reset }),
    ])
    for (const tag of ['div', 'p', 'span', 'em', 'strong']) {
      expect(element.querySelector(tag)?.className).toMatch(/late-/)
    }
    expect(sheet.rules.join('')).toContain('.card:hover .late-')
  })

  it('has the statics other code reads, with no engine for a component with a target', () => {
    const style = createDefaultStyle()
    const Card = style.styled('div', { target: 'card' })({ color: 'red' })
    expect(`${Card}`).toBe('.card')
    expect('_styles' in Card).toBe(true)
    style.configure(options('statics'))
    expect([Card._tag, Card._styles, Card._target]).toEqual(['div', [{ color: 'red' }], 'card'])
    const Plain = style.styled('div')({ color: 'red' })
    expect(`${Plain}`).toMatch(/^\.statics-/)
  })
})

describe('the statics of a definition, in Vue', () => {
  it('never bind: a wrapper that copies them, and styled over it, leave configure open', () => {
    const style = createDefaultStyle()
    const Root = style.styled('div', { target: 'root' })({ color: 'red' })
    const Wrapper = Object.assign(() => null, {
      _styles: Root._styles,
      _tag: Root._tag,
      _shouldForwardProp: Root._shouldForwardProp,
      _target: Root._target,
      toString: () => String(Root),
    })
    const Over = style.styled(Wrapper as never)({ margin: 0 })
    const Further = style.styled(Over)({ padding: 0 })
    expect([Further._tag, Further._target]).toEqual(['div', 'root'])
    const { sheet, ...settings } = options('never')
    style.configure(settings)
    const element = mount(() => h(Further))
    expect(element.querySelector('div')?.className).toContain('root')
    expect(sheet.rules.length).toBeGreaterThan(0)
  })

  it('give the same as the real component, so that composing a stand-in composes the real one', () => {
    const style = createDefaultStyle()
    const filter = (prop: string) => prop !== 'skip'
    const Inner = style.styled('span', { name: 'Inner', target: 'in', shouldForwardProp: filter })({
      color: 'red',
    })
    const Outer = style.styled(Inner, { name: 'Outer', target: 'out' })`
      margin: 0;
    `
    const recorded = [Inner, Outer].map((component) => [
      component._styles,
      component._tag,
      component._shouldForwardProp,
      component._target,
    ])
    style.configure(options('same'))
    const real = createStyle({}, { prefix: 'same' })
    const RealInner = real.styled('span', {
      name: 'Inner',
      target: 'in',
      shouldForwardProp: filter,
    })({
      color: 'red',
    })
    const RealOuter = real.styled(RealInner, { name: 'Outer', target: 'out' })`
      margin: 0;
    `
    expect(recorded).toEqual(
      [RealInner, RealOuter].map((component) => [
        component._styles,
        component._tag,
        component._shouldForwardProp,
        component._target,
      ])
    )
  })
})

describe('configure once, in Vue', () => {
  it('does nothing for the same options by value, and keeps the first options for other ones in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const style = createDefaultStyle()
    const first = options('once')
    style.configure({ prefix: 'once', cache: first.cache, serverTheme: light })
    style.configure({
      prefix: 'once',
      cache: createCache({ prefix: 'once' }),
      serverTheme: structuredClone(light),
    })
    const engine = style.getEngine()
    expect(() => style.configure({ prefix: 'once', serverTheme: other })).not.toThrow()
    expect(style.getEngine()).toBe(engine)
  })

  it('replaces the options with a warning in development, and binds again so that components apply them', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const style = createDefaultStyle()
    const Box = style.styled('div', { name: 'Box' })({ color: 'red' })
    style.configure(options('hot-a'))
    expect(mount(() => h(Box)).querySelector('div')?.className).toMatch(/^hot-a-box-/)
    style.configure(options('hot-b'))
    expect(warn).toHaveBeenCalledTimes(1)
    expect(mount(() => h(Box)).querySelector('div')?.className).toMatch(/^hot-b-box-/)
  })
})

describe('the options in the definition of a component, in Vue', () => {
  it('are those that the real component is made with, also when it is made again', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const style = createDefaultStyle()
    const Box = style.styled('div', { name: 'Box' })({ color: 'red' })
    const definition = readStyledDefinition(Box) as StyledDefinition
    // A key of another package, which nothing here knows.
    definition.options = { ...definition.options, label: 'Other', [Symbol('own')]: 'mine' }
    for (const prefix of ['made-a', 'made-b']) {
      style.configure(options(prefix))
      const element = mount(() => h(Box)).firstElementChild as Element
      expect(element.className).toMatch(new RegExp(`^${prefix}-Other-\\w+$`))
      expect(element.getAttributeNames()).toEqual(['class'])
    }
  })
})

describe('serverTheme and theme in Vue', () => {
  it('reads serverTheme as the base theme, theme as its deprecated alias, and serverTheme when both are given', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const read = (given: { serverTheme?: typeof light; theme?: typeof light }) => {
      resetForTests()
      const style = createDefaultStyle()
      style.configure(given)
      let seen: unknown
      mount(
        defineComponent({
          setup() {
            seen = style.useTheme().value
            return () => null
          },
        })
      )
      return seen
    }
    expect(read({ serverTheme: light })).toBe(light)
    expect(read({ theme: other })).toBe(other)
    expect(warn).not.toHaveBeenCalled()
    expect(read({ serverTheme: light, theme: other })).toBe(light)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
