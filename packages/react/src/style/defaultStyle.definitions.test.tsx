import { render, screen } from '@testing-library/react'
import { createCache, createMemorySheet, px } from '@umber-style/core'
import { readStyledDefinition, type StyledDefinition } from '@umber-style/core/internal'
import { createDefaultStyle } from './defaultStyle'
import { createStyle } from './createStyle'
import { readPrefixStyle } from '../theme/ProviderScope'

const light = {
  palette: { primary: '#0000ff', onPrimary: '#ffffff' },
  space: px(0, 4, 8) as unknown as number[],
}
const other = {
  palette: { primary: '#ff0000', onPrimary: '#000000' },
  space: px(0, 2, 4) as unknown as number[],
}

/** The options of a default style over a memory sheet. */
function options(prefix: string) {
  const sheet = createMemorySheet()
  const cache = createCache({ hasLayers: false, hasPruning: false, prefix, sheet })
  return { sheet, cache, prefix }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('a module that defines before configure', () => {
  it('defines components, sheets, css, keyframes, global styles and wrappers, then configures and renders', () => {
    const style = createDefaultStyle()
    // Everything a module can define at its top level.
    const Card = style.styled('div', { target: 'card' })`
      color: red;
    `
    const Dynamic = style.styled('p', { name: 'Dynamic' })(({ theme }) => ({
      color: theme.palette.primary,
    }))
    const Shorthand = style.styled.span({ margin: 0 })
    const Wrapper = style.styled(Card)({ padding: 4 })
    const Inside = style.styled.em({ [`${Card}:hover &`]: { color: 'blue' } })
    const objects = style.StyleSheet.create({ box: { margin: 1 } })
    const themed = style.StyleSheet.create((theme) => ({
      box: { color: theme.palette.onPrimary },
    }))
    const Handled = style.styled('strong')({ margin: 2 })
    const fade = style.keyframes({ from: { opacity: 0 } }, { label: 'fade' })
    const reset = style.globalStyles({ body: { margin: 0, animation: `${fade} 1s` } })
    const entry = style.css({ padding: 8 })
    const Probe = ({ theme }: { theme?: typeof light }) => <i>{theme?.palette.primary}</i>
    const WithTheme = style.withTheme(Probe)
    const Plain = ({ styles }: { styles?: { box: unknown } }) => <b>{typeof styles?.box}</b>
    const WithStyle = style.withStyle(objects)(Plain)

    // None of it bound the default style: configure still takes its options.
    const { sheet, ...settings } = options('late')
    style.configure({ ...settings, theme: light })

    render(
      <style.ThemeProvider theme={light}>
        <Card data-testid="card" />
        <Dynamic data-testid="dynamic" />
        <Shorthand data-testid="shorthand" />
        <Wrapper data-testid="wrapper" />
        <Inside data-testid="inside" />
        <Handled data-testid="handled" style={[themed.box, entry]} />
        <WithTheme />
        <WithStyle />
        <style.Global styles={reset} />
      </style.ThemeProvider>
    )
    for (const id of ['card', 'dynamic', 'shorthand', 'wrapper', 'inside', 'handled']) {
      expect(screen.getByTestId(id).className).toMatch(/late-/)
    }
    expect(screen.getByTestId('card').className).toContain('card')
    expect(screen.getByText(light.palette.primary).tagName).toBe('I')
    expect(screen.getByText('object').tagName).toBe('B')
    expect(sheet.rules).toContain(`@keyframes ${fade}{0%{opacity:0;}}`)
    // The component selector of a target is written in the rule of the component that names it.
    expect(sheet.rules.join('')).toContain('.card:hover .late-')
  })

  it('has the statics other code reads at module level, with no engine for a component with a target', () => {
    const style = createDefaultStyle()
    const Card = style.styled('div', { target: 'card' })({ color: 'red' })
    expect(`${Card}`).toBe('.card')
    expect('_styles' in Card).toBe(true)
    expect(Object.keys(Card)).toEqual(
      expect.arrayContaining(['_styles', '_tag', '_shouldForwardProp', '_target', 'toString'])
    )
    // The statics are not read yet: configure still works.
    const { sheet, ...settings } = options('statics')
    style.configure(settings)
    expect(Card._tag).toBe('div')
    expect(Card._styles).toEqual([{ color: 'red' }])
    expect(Card._target).toBe('card')
    expect(Card._shouldForwardProp).toBeUndefined()
    render(<Card data-testid="card" />)
    expect(sheet.rules.length).toBeGreaterThan(0)
  })

  it('makes the real component when the selector of one with no target is read, which binds the default style', () => {
    const style = createDefaultStyle()
    const Plain = style.styled('div')({ color: 'red' })
    const { sheet, ...settings } = options('plain')
    style.configure(settings)
    expect(`${Plain}`).toMatch(/^\.plain-/)
    render(<Plain data-testid="plain" />)
    expect(`.${screen.getByTestId('plain').className}`).toBe(`${Plain}`)
    expect(sheet.rules.length).toBeGreaterThan(0)
  })

  it('styles a component that was defined before configure with the statics of the one it wraps', () => {
    const style = createDefaultStyle()
    const Inner = style.styled('div', { target: 'inner' })({ color: 'red' })
    const Outer = style.styled(Inner, { target: 'outer' })({ margin: 0 })
    style.configure(options('wrap'))
    render(<Outer data-testid="outer" />)
    const element = screen.getByTestId('outer')
    expect(element.tagName).toBe('DIV')
    expect(element.className).toContain('inner')
    expect(element.className).toContain('outer')
    expect(Outer._target).toBe('inner outer')
  })

  it('keeps the statics of a component through withTheme, with no engine', () => {
    const style = createDefaultStyle()
    const Card = style.styled('div', { target: 'card' })({ color: 'red' })
    const Themed = style.withTheme(Card as never) as unknown as Record<string, unknown>
    style.configure(options('with'))
    expect(Themed._tag).toBe('div')
  })
})

describe('the statics of a definition', () => {
  /** A wrapper made as a library does, copying the statics of the component it wraps when it is defined. */
  function wrap<C extends object>(Root: C & Record<string, unknown>) {
    return Object.assign(() => null, {
      _styles: Root._styles,
      _tag: Root._tag,
      _shouldForwardProp: Root._shouldForwardProp,
      _target: Root._target,
      toString: () => String(Root),
    })
  }

  it('never bind: a wrapper that copies them, and styled over it, leave configure open', () => {
    const style = createDefaultStyle()
    const Root = style.styled('div', { target: 'root' })({ color: 'red' })
    const Wrapper = wrap(Root as never)
    const Over = style.styled(Wrapper as never)({ margin: 0 })
    const Further = style.styled(Over)({ padding: 0 })
    expect(Wrapper._tag).toBe('div')
    expect([Further._tag, Further._target]).toEqual(['div', 'root'])
    // Nothing bound the default style, so configure still takes its options.
    const { sheet, ...settings } = options('never')
    style.configure(settings)
    render(<Further data-testid="further" />)
    expect(screen.getByTestId('further').className).toContain('root')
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
    const recorded = {
      Inner: [Inner._styles, Inner._tag, Inner._shouldForwardProp, Inner._target],
      Outer: [Outer._styles, Outer._tag, Outer._shouldForwardProp, Outer._target],
    }
    const { sheet, ...settings } = options('same')
    style.configure(settings)
    render(<Outer data-testid="outer" {...{ skip: 'x' }} />)
    // What the engine's own styled gives, read from the real components after binding.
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
    expect(recorded.Inner).toEqual([
      RealInner._styles,
      RealInner._tag,
      RealInner._shouldForwardProp,
      RealInner._target,
    ])
    expect(recorded.Outer).toEqual([
      RealOuter._styles,
      RealOuter._tag,
      RealOuter._shouldForwardProp,
      RealOuter._target,
    ])
    const { className } = screen.getByTestId('outer')
    expect(className).toContain('in out')
    expect(sheet.rules.join('')).toContain('margin:0')
    expect(screen.getByTestId('outer').getAttribute('skip')).toBeNull()
  })
})

describe('configure once', () => {
  it('does nothing for the same options by value, before and after the style is bound', () => {
    const style = createDefaultStyle()
    const first = options('same')
    style.configure({ prefix: 'same', cache: first.cache, theme: light })
    // The same prefix, the cache of the same key and a theme of the same contents.
    style.configure({ prefix: 'same', cache: options('same').cache, theme: structuredClone(light) })
    expect(style.getEngine().cache).toBe(first.cache)
    style.configure({ prefix: 'same', cache: options('same').cache, theme: structuredClone(light) })
    expect(style.getEngine().cache).toBe(first.cache)
  })

  it('keeps the first options for other ones in production, before and after binding', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const style = createDefaultStyle()
    style.configure({ ...options('prod'), theme: light })
    expect(() => style.configure({ ...options('prod'), theme: other })).not.toThrow()
    const engine = style.getEngine()
    expect(() => style.configure({ ...options('prod'), theme: other })).not.toThrow()
    expect(style.getEngine()).toBe(engine)
    expect(style.getEngine().givenTheme).toBe(light)
  })

  it('throws "before the default style is used" for a first call after the style was used', () => {
    const style = createDefaultStyle()
    style.getEngine()
    expect(() => style.configure({ prefix: 'late' })).toThrow(
      'configure must be called before the default style is used.'
    )
  })

  it.each([
    [
      'a sheet was read',
      (style: ReturnType<typeof createDefaultStyle>) => {
        const sheet = style.StyleSheet.create({ box: { margin: 1 } })
        const readAtTop = () => sheet.box
        readAtTop()
      },
    ],
    [
      'a styled component was rendered',
      (style: ReturnType<typeof createDefaultStyle>) => {
        const Card = style.styled.div({ margin: 1 })
        const readAtTop = () => render(<Card />)
        readAtTop()
      },
    ],
  ])('names, in development, the code where %s first', (_, use) => {
    vi.stubEnv('NODE_ENV', 'development')
    const style = createDefaultStyle()
    use(style)
    expect(() => style.configure({ prefix: 'late' })).toThrow(
      /first used here:[\s\S]*readAtTop[\s\S]*defaultStyle\.definitions\.test\.tsx/
    )
  })

  it('replaces the options with a warning in development, before binding', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const style = createDefaultStyle()
    style.configure({ ...options('dev-a'), theme: light })
    style.configure({ ...options('dev-b'), theme: other })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(style.getEngine().cache.prefix).toBe('dev-b')
    expect(style.getEngine().givenTheme).toBe(other)
  })

  it('binds again in development, so that a hot reload of the theme module applies to components already defined', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const style = createDefaultStyle()
    const Box = style.styled('div', { name: 'Box' })({ color: 'red' })
    style.configure(options('hot-a'))
    const { unmount } = render(<Box data-testid="box" />)
    expect(screen.getByTestId('box').className).toMatch(/^hot-a-box-/)
    unmount()
    const before = style.getEngine()
    style.configure(options('hot-b'))
    expect(style.getEngine() === before).toBe(false)
    render(<Box data-testid="again" />)
    expect(screen.getByTestId('again').className).toMatch(/^hot-b-box-/)
  })
})

describe('the options in the definition of a component', () => {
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
      const { container, unmount } = render(<Box />)
      const [element] = container.children
      expect(element.className).toMatch(new RegExp(`^${prefix}-Other-\\w+$`))
      expect(element.getAttributeNames()).toEqual(['class'])
      unmount()
    }
  })
})

describe('serverTheme and theme in the client build', () => {
  it('reads serverTheme as the theme of a tree with no provider, and the engine as its base theme', () => {
    const style = createDefaultStyle()
    style.configure({ ...options('st-b'), serverTheme: light })
    expect(style.getEngine().givenTheme).toBe(light)
    const Probe = () => <i>{JSON.stringify(style.useTheme())}</i>
    render(<Probe />)
    expect(screen.getByText(JSON.stringify(light))).toBeTruthy()
  })

  it('reads theme, its deprecated alias, the same way', () => {
    const style = createDefaultStyle()
    style.configure({ ...options('st-a'), theme: light })
    expect(style.getEngine().givenTheme).toBe(light)
  })

  it('reads serverTheme over theme when both are given, with one warning in development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const style = createDefaultStyle()
    style.configure({ ...options('st-c'), serverTheme: light, theme: other })
    expect(style.getEngine().givenTheme).toBe(light)
    expect(style.getEngine().givenTheme).toBe(light)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toMatch(/both serverTheme and theme/)
  })

  it('gives the claimed prefix the serverTheme as its holder base theme, before the style is used', () => {
    const style = createDefaultStyle()
    style.configure({ prefix: 'st-claim', serverTheme: light })
    expect(readPrefixStyle('st-claim').holder?.givenTheme).toBe(light)
    expect(style.ThemeContext).toBe(readPrefixStyle('st-claim').contexts.ThemeContext)
  })
})
