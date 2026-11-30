import { render, screen } from '@testing-library/react'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createDefaultStyle } from './defaultStyle'
import { readPrefixStyle } from './ProviderScope'

const light = { palette: { primary: '#0000ff', onPrimary: '#ffffff' }, space: [0, 4, 8] }
const other = { palette: { primary: '#ff0000', onPrimary: '#000000' }, space: [0, 2, 4] }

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

  it('throws "configure was already called." for other options in production, before and after binding', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const style = createDefaultStyle()
    style.configure({ ...options('prod'), theme: light })
    expect(() => style.configure({ ...options('prod'), theme: other })).toThrow(
      'configure was already called.'
    )
    style.getEngine()
    expect(() => style.configure({ ...options('prod'), theme: other })).toThrow(
      'configure was already called.'
    )
    expect(style.getEngine().givenTheme).toBe(light)
  })

  it('throws "before the default style is used" for a first call after the style was used', () => {
    const style = createDefaultStyle()
    style.getEngine()
    expect(() => style.configure({ prefix: 'late' })).toThrow(
      'configure must be called before the default style is used.'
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
