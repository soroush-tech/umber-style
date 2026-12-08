import { createCache, createMemorySheet } from '../cache'
import { readThemeSet, type ThemeSetProps } from '../theme'
import { createEngine, createLazyEngine } from './createEngine'

const light = { palette: { primary: '#0000ff', text: '#111111' } }
const dark = { palette: { primary: '#8888ff', text: '#eeeeee' } }
const contrast = { palette: { primary: '#000000', text: '#ffffff' } }

function setup(props: ThemeSetProps = {}, isOutermost = true) {
  const sheet = createMemorySheet()
  const cache = createCache({ hasLayers: true, prefix: 'r', sheet })
  const settings = readThemeSet(
    { themes: { light, dark, contrast }, defaultTheme: 'light', ...props },
    { isOutermost }
  ) as NonNullable<ReturnType<typeof readThemeSet>>
  const rule = (text: string) => sheet.rules.find((entry) => entry.includes(text))
  return { sheet, cache, settings, rule }
}

describe('declareRootSet', () => {
  it('declares every name as one rule in the theme layer, and returns the id of the set', () => {
    const { cache, settings, rule } = setup()
    const engine = createEngine(light, { cache })
    const id = engine.declareRootSet(settings, { light, dark, contrast })
    expect(id).toMatch(/^r-root-/)
    engine.css({ color: engine.refs.palette.primary })
    expect(rule('@layer r-theme{')).toBe(
      '@layer r-theme{:where(:root){--r-palette-primary:#0000ff;color-scheme:light;}' +
        ':root[data-theme="light"],:host([data-theme="light"]){--r-palette-primary:#0000ff;color-scheme:light;}' +
        ':root[data-theme="dark"],:host([data-theme="dark"]){--r-palette-primary:#8888ff;color-scheme:dark;}' +
        ':root[data-theme="contrast"],:host([data-theme="contrast"]){--r-palette-primary:#000000;}}'
    )
    expect(engine.declareRootSet(settings, { light, dark, contrast })).toBe(id)
  })

  it('is another id when a theme or the attribute differs, and gives the engine its base theme', () => {
    const { cache, settings } = setup({ attribute: 'data-mode' })
    const engine = createLazyEngine<typeof light>({ cache })
    const first = engine.declareRootSet(settings, { light, dark, contrast })
    expect(engine.baseTheme).toBe(light)
    const second = engine.declareRootSet(settings, { light, dark, contrast: light })
    expect(second).not.toBe(first)
  })

  it('writes the dark choice of system under a media rule, and the light one as the default', () => {
    const { cache, settings, rule } = setup({ defaultTheme: 'system' })
    const engine = createEngine(light, { cache })
    engine.declareRootSet(settings, { light, dark, contrast })
    engine.css({ color: engine.refs.palette.text })
    expect(rule('@layer r-theme{')).toContain(
      ':where(:root){--r-palette-text:#111111;color-scheme:light;}'
    )
    expect(rule('@layer r-theme{')).toContain(
      '@media (prefers-color-scheme: dark){:where(:root:not([data-theme])){--r-palette-text:#eeeeee;color-scheme:dark;}}'
    )
  })
})

describe('declareThemeSet', () => {
  it('follows the page: a class with a block for the default and each other name', () => {
    const { cache, settings, rule } = setup({}, false)
    const engine = createEngine(light, { cache })
    const className = engine.declareThemeSet(
      settings,
      { light: {}, dark: dark, contrast: contrast } as never,
      'following'
    )
    const [id, boundary] = className.split(' ')
    expect(id).toMatch(/^r-theme-/)
    expect(boundary).toBe('r-boundary')
    engine.css({ color: engine.refs.palette.text })
    expect(rule(`.${id}:not([data-theme])`)).toContain(
      `@scope ([data-theme="dark"]) to ([data-theme]){.${id}:not([data-theme]){--r-palette-text:#eeeeee;}}`
    )
    expect(
      engine.declareThemeSet(settings, { light: {}, dark, contrast } as never, 'following')
    ).toBe(className)
  })

  it('has a switch: a block for each name with the whole theme, and no scheme marker', () => {
    const { cache, settings, rule } = setup({ switchKey: 'panel' }, false)
    const engine = createEngine(light, { cache })
    const className = engine.declareThemeSet(
      settings,
      { light, dark, contrast } as never,
      'switch',
      [light, dark] as never
    )
    const [id, ...markers] = className.split(' ')
    expect(markers).toEqual(['r-boundary'])
    engine.css({ color: engine.refs.palette.text })
    const text = rule(`.${id}[data-theme="dark"]`)
    expect(text).toContain(
      `.${id}[data-theme="light"]{--r-palette-text:#111111;color-scheme:light;}`
    )
    expect(text).toContain(`.${id}[data-theme="dark"]{--r-palette-text:#eeeeee;color-scheme:dark;}`)
    expect(text).toContain(`.${id}[data-theme="contrast"]{--r-palette-text:#ffffff;}`)
  })

  it('leaves to the page what no name and no state above changes', () => {
    const { cache, settings, rule } = setup({ switchKey: 'panel' }, false)
    const engine = createEngine(light, { cache })
    const same = { palette: { primary: '#0000ff', text: '#111111' } }
    const [id] = engine
      .declareThemeSet(settings, { light, dark: same, contrast: same } as never, 'switch', [
        same,
      ] as never)
      .split(' ')
    engine.css({ color: engine.refs.palette.primary })
    expect(rule(`.${id}[data-theme`)).not.toContain('--r-palette-primary')
  })
})

describe('the parts that are not variables', () => {
  const withBreakpoints = (sm: string) => ({ ...light, breakpoints: { sm } })

  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('warns once, in development, when two themes of a set differ in an asIs part', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { cache, settings } = setup({ themes: { light: {}, dark: {} } as never })
    const engine = createEngine(withBreakpoints('1px'), { cache })
    const themes = { light: withBreakpoints('1px'), dark: withBreakpoints('2px') }
    engine.declareRootSet(settings, themes as never)
    engine.declareRootSet(settings, themes as never)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain(
      'differ in a part that is not a variable (asIs): breakpoints'
    )
  })

  it('does not warn when the asIs parts are the same', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { cache, settings } = setup()
    const engine = createEngine(withBreakpoints('1px'), { cache })
    engine.declareRootSet(settings, {
      light: withBreakpoints('1px'),
      dark: { ...dark, breakpoints: { sm: '1px' } },
      contrast: withBreakpoints('1px'),
    } as never)
    expect(warn).not.toHaveBeenCalled()
  })
})
