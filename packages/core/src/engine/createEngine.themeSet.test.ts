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

  it('stays on a name: the class has the attribute, the whole theme of the mode and its scheme marker', () => {
    const { cache, settings, rule } = setup({ mode: 'dark' }, false)
    const engine = createEngine(light, { cache })
    const className = engine.declareThemeSet(settings, { dark }, 'fixed')
    const [id, , scheme] = className.split(' ')
    expect(scheme).toBe('r-scheme-dark')
    engine.css({ color: engine.refs.palette.text })
    expect(rule(`.${id}[data-theme="dark"]`)).toBe(
      `@layer r-theme{.${id}[data-theme="dark"]{--r-palette-text:#eeeeee;color-scheme:dark;}}`
    )
  })

  it('has no scheme marker for a name with no color scheme', () => {
    const { cache, settings } = setup({ mode: 'contrast' }, false)
    const engine = createEngine(light, { cache })
    expect(engine.declareThemeSet(settings, { contrast }, 'fixed').split(' ')).toHaveLength(2)
  })
})
