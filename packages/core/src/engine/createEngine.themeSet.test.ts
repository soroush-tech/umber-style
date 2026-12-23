import { createCache, createMemorySheet } from '../cache'
import { at } from '../style'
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
      '@layer r-theme{:where(:root),:root[data-theme="light"],:host([data-theme="light"]){--r-palette-primary:#0000ff;color-scheme:light;}' +
        ':root[data-theme="dark"],:host([data-theme="dark"]){--r-palette-primary:#8888ff;color-scheme:dark;}' +
        ':root[data-theme="contrast"],:host([data-theme="contrast"]){--r-palette-primary:#000000;}}'
    )
    expect(engine.declareRootSet(settings, { light, dark, contrast })).toBe(id)
  })

  it('is the root set of the pages that render it only, when a render declares it', () => {
    const { cache, settings } = setup()
    const engine = createEngine(light, { cache })
    const name = engine.css({ color: engine.refs.palette.primary })
    const id = engine.declareRootSet(settings, { light, dark, contrast }, { isRendered: true })
    expect(cache.extractPage([name]).css).not.toContain(':root')
    expect(cache.extractPage([name], { carried: new Set([id]) }).css).not.toContain(':root')
    engine.declareRootSet(settings, { light, dark, contrast })
    expect(cache.extractPage([name]).css).toContain(':where(:root)')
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
      ':where(:root),:root[data-theme="light"],:host([data-theme="light"]){--r-palette-text:#111111;color-scheme:light;}'
    )
    expect(rule('@layer r-theme{')).toContain(
      '@media (prefers-color-scheme: dark){:where(:root:not([data-theme])){--r-palette-text:#eeeeee;color-scheme:dark;}}'
    )
  })
})

describe('the CSS of each set-up of a set', () => {
  const pink = { palette: { primary: '#aa0055', text: '#aa0055' } }
  const blue = { palette: { primary: '#0033aa', text: '#0033aa' } }
  const lightValues = '{--r-palette-text:#111111;color-scheme:light;}'
  const darkValues = '{--r-palette-text:#eeeeee;color-scheme:dark;}'
  const named = (name: string) => `:root[data-theme="${name}"],:host([data-theme="${name}"])`
  const first = (name: string) => `:where(:root),${named(name)}`
  const prefers = (query: string, rule: string) => `@media ${query}{${rule}}`

  /** The text of the rule of the root set that `props` and `themes` make. */
  function write(props: ThemeSetProps, themes: Record<string, object> = { light, dark }) {
    const { cache, settings, rule } = setup({ themes, defaultTheme: undefined, ...props })
    const engine = createEngine(light, { cache })
    engine.declareRootSet(settings, themes as Record<string, typeof light>)
    engine.css({ color: engine.refs.palette.text })
    return rule('@layer r-theme{')
  }

  const wrap = (...rules: string[]) => `@layer r-theme{${rules.join('')}}`

  it('off, default light: the default and its name share a block', () => {
    expect(write({})).toBe(wrap(`${first('light')}${lightValues}`, `${named('dark')}${darkValues}`))
  })

  it('off, default dark', () => {
    expect(write({ defaultTheme: 'dark' })).toBe(
      wrap(`${first('dark')}${darkValues}`, `${named('light')}${lightValues}`)
    )
  })

  it('off, other names: the first is the default', () => {
    expect(write({}, { pink, blue })).toBe(
      wrap(
        `${first('pink')}{--r-palette-text:#aa0055;}`,
        `${named('blue')}{--r-palette-text:#0033aa;}`
      )
    )
  })

  it("on, a 'system' default: a media rule for the dark theme with no attribute", () => {
    const text = wrap(
      `${first('light')}${lightValues}`,
      `${named('dark')}${darkValues}`,
      prefers('(prefers-color-scheme: dark)', `:where(:root:not([data-theme]))${darkValues}`)
    )
    expect(write({ system: true })).toBe(text)
    expect(write({ defaultTheme: 'system' })).toBe(text)
  })

  it('on, a named default: two media rules on the marker `system`', () => {
    const marked = named('system')
    expect(write({ system: true, defaultTheme: 'dark' })).toBe(
      wrap(
        `${first('dark')}${darkValues}`,
        `${named('light')}${lightValues}`,
        prefers('(prefers-color-scheme: dark)', `${marked}${darkValues}`),
        prefers('not (prefers-color-scheme: dark)', `${marked}${lightValues}`)
      )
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

  it('warns in tests too, where NODE_ENV is test, and not in production', () => {
    const themes = { light: withBreakpoints('1px'), dark: withBreakpoints('2px') }
    vi.stubEnv('NODE_ENV', 'test')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const first = setup({ themes: { light: {}, dark: {} } as never })
    createEngine(withBreakpoints('1px'), { cache: first.cache }).declareRootSet(
      first.settings,
      themes as never
    )
    expect(warn).toHaveBeenCalledTimes(1)
    vi.stubEnv('NODE_ENV', 'production')
    const second = setup({ themes: { light: {}, dark: {} } as never })
    createEngine(withBreakpoints('1px'), { cache: second.cache }).declareRootSet(
      second.settings,
      themes as never
    )
    expect(warn).toHaveBeenCalledTimes(1)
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

describe('the conditions of a page with a theme set', () => {
  const GUARD =
    ':where(:not(.r-scheme-light,.r-scheme-dark,.r-scheme-light *,.r-scheme-dark *,[data-theme],[data-theme] *))'

  it('reads the attribute and the schemes of the set that declareRootSet declared', () => {
    const { cache, settings, sheet } = setup({ defaultTheme: 'system' })
    const engine = createEngine(light, { cache })
    engine.declareRootSet(settings, { light, dark, contrast })
    const card = engine.css({
      ...at(engine.when('dark'), { opacity: 0.5 }),
      ...at(engine.whenScheme('dark'), { boxShadow: 'none' }),
    })
    const rules = sheet.rules.filter((rule) => rule.includes(card))
    expect(rules).toEqual([
      `@layer r-components{@scope ([data-theme="dark"]) to ([data-theme]){.${card}{opacity:0.5;}}}`,
      `@layer r-components{@media (prefers-color-scheme: dark){.${card}:where(:not([data-theme],[data-theme] *)){opacity:0.5;}}}`,
      `@layer r-components{@scope (.r-scheme-dark) to (.r-scheme-light,.r-scheme-dark,[data-theme]){.${card}{box-shadow:none;}}}`,
      `@layer r-components{@scope ([data-theme="dark"]) to (.r-scheme-light,.r-scheme-dark,[data-theme]){.${card}{box-shadow:none;}}}`,
      `@layer r-components{@media (prefers-color-scheme: dark){.${card}${GUARD}{box-shadow:none;}}}`,
    ])
  })

  it('leaves out the names whose color scheme is not light or dark, and takes the attribute given', () => {
    const { cache, settings, sheet } = setup({
      attribute: 'data-mode',
      colorSchemes: { contrast: 'light dark', dark: 'dark' },
    })
    const engine = createEngine(light, { cache })
    engine.declareRootSet(settings, { light, dark, contrast })
    const card = engine.css({ ...at(engine.whenScheme('dark'), { boxShadow: 'none' }) })
    expect(sheet.rules.filter((rule) => rule.includes(card))).toEqual([
      `@layer r-components{@scope (.r-scheme-dark) to (.r-scheme-light,.r-scheme-dark,[data-mode]){.${card}{box-shadow:none;}}}`,
      `@layer r-components{@scope ([data-mode="dark"]) to (.r-scheme-light,.r-scheme-dark,[data-mode]){.${card}{box-shadow:none;}}}`,
    ])
  })

  it('registers the set without declaring it, for a provider that declares it elsewhere', () => {
    const { cache, settings, sheet } = setup()
    const engine = createEngine(light, { cache })
    engine.registerThemeSet(settings)
    const card = engine.css({ ...at(engine.when('light'), { opacity: 0.5 }) })
    expect(sheet.rules.filter((rule) => rule.includes(card))).toEqual([
      `@layer r-components{@scope ([data-theme="light"]) to ([data-theme]){.${card}{opacity:0.5;}}}`,
      `@layer r-components{.${card}:where(:not([data-theme],[data-theme] *)){opacity:0.5;}}`,
    ])
  })

  it('does not change a page with no set: a name has only its scope, a scheme only its marker rules', () => {
    const { cache, sheet } = setup()
    const engine = createEngine(light, { cache })
    const card = engine.css({
      ...at(engine.when('dark'), { opacity: 0.5 }),
      ...at(engine.whenScheme('dark'), { boxShadow: 'none' }),
    })
    expect(sheet.rules.filter((rule) => rule.includes(card))).toEqual([
      `@layer r-components{@scope ([data-theme="dark"]) to ([data-theme]){.${card}{opacity:0.5;}}}`,
      `@layer r-components{@scope (.r-scheme-dark) to (.r-scheme-light,.r-scheme-dark){.${card}{box-shadow:none;}}}`,
      `@layer r-components{@media (prefers-color-scheme: dark){.${card}:where(:not(.r-scheme-light,.r-scheme-dark,.r-scheme-light *,.r-scheme-dark *)){box-shadow:none;}}}`,
    ])
  })

  it('throws for a name that is not letters, digits, underscores and hyphens', () => {
    const { cache } = setup()
    const engine = createEngine(light, { cache })
    expect(() => engine.when('a b')).toThrow(TypeError)
  })
})
