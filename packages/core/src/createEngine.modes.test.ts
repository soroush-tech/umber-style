import { createCache, createMemorySheet } from './cache'
import { createEngine, createLazyEngine } from './createEngine'
import { defineTheme } from './defineTheme'
import { mergeTheme } from './themeInput'
import { asIs, fallback, val, variable } from './tokenMarks'
import type { EngineOptions, StyleInput } from './types'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

/** An engine of `theme`, over a memory sheet, and what its rules say. */
function setup<T extends object>(theme: T, options: EngineOptions = {}) {
  const sheet = createMemorySheet()
  const cache = createCache({
    prefix: 'm',
    sheet,
    hasPruning: false,
    hasLayers: false,
    hasDevChecks: true,
  })
  const engine = createEngine(theme, { cache, ...options })
  /** The rule of a component with `style`. */
  const ruleOf = (style: unknown) => {
    const className = engine.createStyler({}, [style as StyleInput]).getClassName({})
    return sheet.rules.find((rule) => rule.includes(`.${className}{`)) as string
  }
  return { engine, ruleOf, sheet }
}

describe('the modes of $modes, in a rule and in the real values', () => {
  const theme = {
    $modes: { palette: 'variable', soft: 'fallback', layers: 'val', settings: 'asIs' },
    palette: { primary: '#0b57d0' },
    soft: { tone: '#eee' },
    layers: { modal: 100 },
    settings: { depth: 3 },
  }

  it('write variable, fallback, the real value and the real value in a rule', () => {
    const { engine, ruleOf } = setup(theme)
    const { refs } = engine
    expect(
      ruleOf({
        color: refs.palette.primary,
        background: refs.soft.tone,
        zIndex: refs.layers.modal,
        order: refs.settings.depth,
      })
    ).toContain(
      'color:var(--m-palette-primary);background:var(--m-soft-tone, #eee);z-index:100;order:3;'
    )
  })

  it('declare the variable and the fallback in the root, and neither of the other two', () => {
    const { engine } = setup(theme)
    expect(engine.readThemeText(theme).names).toEqual(['--m-palette-primary', '--m-soft-tone'])
  })

  it('give a style function the references, and useTheme the real values', () => {
    const { engine } = setup(theme)
    const view = engine.createThemeView(theme)
    expect(view.palette.primary).toBe('var(--m-palette-primary)')
    expect(view.layers.modal).toBe(100)
    expect(view.settings.depth).toBe(3)
    expect(theme.palette.primary).toBe('#0b57d0')
  })

  it('give the same output as the old names and as rawKeys', () => {
    const plain = {
      palette: { primary: '#0b57d0' },
      layers: { modal: 100 },
      settings: { depth: 3 },
    }
    const old = setup(plain, { modes: { layers: 'inline', settings: 'raw' } }).engine
    const current = setup(plain, { modes: { layers: 'val', settings: 'asIs' } }).engine
    const keys = setup(plain, { rawKeys: ['layers', 'settings'] }).engine
    const own = setup({ ...plain, $modes: { layers: 'inline', settings: 'raw' } }).engine
    expect(old.refs).toEqual(current.refs)
    expect(old.refs).toEqual(keys.refs)
    expect(old.readThemeText(plain).names).toEqual(current.readThemeText(plain).names)
    expect(old.readThemeText(plain).names).toEqual(keys.readThemeText(plain).names)
    expect(own.readThemeText(plain).names).toEqual(current.readThemeText(plain).names)
  })
})

describe('the same theme written four ways gives the same classes and declarations', () => {
  const written = () => ({
    palette: { primary: '#0b57d0' },
    settings: { depth: 3, inner: { color: '#222' } },
    layers: { modal: 100 },
  })
  const modes = { settings: 'asIs', 'settings.inner': 'variable', layers: 'val' } as const
  const authored = { ...written(), $modes: modes }
  const marked = defineTheme({
    ...written(),
    settings: asIs({ depth: 3, inner: variable({ color: '#222' }) }),
    layers: val({ modal: 100 }),
  })

  it('by hand, by marks and defineTheme, through JSON, and through structuredClone', () => {
    const results = [
      authored,
      marked,
      JSON.parse(JSON.stringify(marked)) as typeof authored,
      structuredClone(marked),
    ].map((theme) => {
      const { engine, ruleOf } = setup(theme)
      return {
        text: engine.readThemeText(theme),
        theme: engine.themeClass(theme),
        rule: ruleOf({
          color: engine.refs.settings.inner.color,
          order: engine.refs.layers.modal,
        }),
      }
    })
    for (const result of results.slice(1)) expect(result).toEqual(results[0])
    expect(results[0].text.names).toEqual(['--m-palette-primary', '--m-settings-inner-color'])
  })
})

describe('precedence', () => {
  it('the $modes of the theme beat modes, which beat rawKeys, on the same path', () => {
    const theme = {
      $modes: { a: 'asIs' },
      a: { x: 1 },
      b: { y: 2 },
      c: { z: 3 },
      d: { w: 4 },
    }
    const { engine } = setup(theme, {
      modes: { a: 'variable', b: 'asIs', c: 'variable' },
      rawKeys: ['b', 'c', 'd'],
    })
    expect(engine.refs.a.x).toBe(1)
    expect(engine.refs.b.y).toBe(2)
    expect(engine.refs.c.z).toBe('var(--m-c-z)')
    expect(engine.refs.d.w).toBe(4)
  })

  it('the most specific path wins, whichever of $modes and modes gave it', () => {
    const theme = { $modes: { a: 'asIs', 'b.y': 'asIs' }, a: { x: { n: 1 } }, b: { y: 2, z: 3 } }
    const { engine } = setup(theme, { modes: { 'a.x': 'variable', b: 'asIs' } })
    expect(engine.refs.a.x.n).toBe('var(--m-a-x-n)')
    expect(engine.refs.b.y).toBe(2)
    expect(engine.refs.b.z).toBe(3)
  })
})

describe('a nested provider theme', () => {
  const base = defineTheme({
    ds: asIs({ gap: 1, inner: variable({ color: '#111' }) }),
    other: { a: 1 },
  })

  it('adds its $modes to those of the theme above, path by path', () => {
    const { engine } = setup(base)
    const nested = mergeTheme(base, {
      $modes: { other: 'val' },
      ds: { gap: 2, inner: { color: '#222' } },
    } as never)
    expect(nested.$modes).toEqual({ ds: 'asIs', 'ds.inner': 'variable', other: 'val' })
    const view = engine.createThemeView(nested)
    expect(view.ds.gap).toBe(2)
    expect(view.ds.inner.color).toBe('var(--m-ds-inner-color)')
    expect(view.other.a).toBe(1)
    expect(engine.readThemeText(nested).names).toEqual(['--m-ds-inner-color'])
  })

  it('reads the modes of the theme above for a theme that does not say them', () => {
    const { engine } = setup(base)
    const plain = { ds: { gap: 2, inner: { color: '#222' } }, other: { a: 5 } }
    expect(engine.themeClass(plain)).toContain('m-theme')
    expect(engine.readThemeText(plain).names).toEqual(['--m-ds-inner-color', '--m-other-a'])
  })
})

describe('$modes is data', () => {
  const theme = { $modes: { layers: 'val' }, layers: { modal: 100 }, palette: { primary: '#111' } }

  it('is no variable, and no class changes with it', () => {
    const { engine } = setup(theme)
    expect(engine.readThemeText(theme).names).toEqual(['--m-palette-primary'])
    const same = { ...theme, $modes: { layers: 'val' } }
    expect(engine.themeClass(same)).toBe(engine.themeClass(theme))
    expect(engine.refs.$modes).toBe(theme.$modes)
    expect(JSON.stringify(engine.createThemeView(theme).$modes)).toBe('{"layers":"val"}')
  })

  it('a theme with other modes is another theme with its own declarations', () => {
    const { engine } = setup(theme)
    const other = { ...theme, $modes: { layers: 'variable' } }
    expect(engine.readThemeText(other).names).toEqual(['--m-layers-modal', '--m-palette-primary'])
  })
})

describe('the development warnings of the modes of a theme', () => {
  /** The messages that `console.warn` got. */
  const warnings = () => (console.warn as unknown as ReturnType<typeof vi.fn>).mock.calls.flat()

  it('say that a mark needs defineTheme, by path, once, and ignore the mark', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const theme = { layers: val({ modal: 100 }), palette: fallback({ primary: '#111' }) }
    const { engine } = setup(theme)
    expect(engine.refs.layers.modal).toBe('var(--m-layers-modal)')
    engine.readThemeText(theme)
    expect(warnings()).toEqual([
      '[m] "layers" is marked val (a mark of val(), asIs(), fallback() or variable()), but the theme did not go through defineTheme, so the mark is ignored. Call defineTheme on the theme, or give the path its mode in $modes.',
      '[m] "palette" is marked fallback (a mark of val(), asIs(), fallback() or variable()), but the theme did not go through defineTheme, so the mark is ignored. Call defineTheme on the theme, or give the path its mode in $modes.',
    ])
  })

  it('name the theme when the root is marked', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    setup(val({ a: 1 }))
    expect(warnings()).toEqual([
      '[m] the theme is marked val (a mark of val(), asIs(), fallback() or variable()), but the theme did not go through defineTheme, so the mark is ignored. Call defineTheme on the theme, or give the path its mode in $modes.',
    ])
  })

  it('say nothing of a theme that went through defineTheme', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const theme = defineTheme({ layers: val({ modal: 100 }) })
    const { engine } = setup(theme)
    engine.readThemeText(theme)
    expect(warnings()).toEqual([])
  })

  it('say that a $modes path matches no key of the theme, and that an entry is no mode', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const theme = {
      $modes: { layers: 'val', 'layer.modal': 'val', 'palette.*': 'asIs', '': 'asIs', bad: 'asis' },
      layers: { modal: 100 },
      palette: { primary: '#111' },
      bad: { x: 1 },
    }
    setup(theme)
    expect(warnings()).toEqual([
      '[m] The $modes entry "bad" is "asis", which is no mode (variable, fallback, val or asIs), so it is ignored.',
      '[m] The $modes path "layer.modal" matches no key of the theme, so it does nothing: check it against the theme.',
    ])
  })

  it('say it too for a theme that a provider merged, when its view is made', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { engine } = setup({ a: { b: 1 } })
    engine.createThemeView({ $modes: { 'a.c': 'val' }, a: { b: 2 } } as never)
    expect(warnings()).toEqual([
      '[m] The $modes path "a.c" matches no key of the theme, so it does nothing: check it against the theme.',
    ])
  })

  it('say nothing without the development checks', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const theme = { $modes: { gone: 'val' }, layers: val({ modal: 100 }) }
    const cache = createCache({ prefix: 'm', sheet: createMemorySheet() })
    const engine = createEngine(theme, { cache })
    engine.createThemeView(theme)
    engine.readThemeText(theme)
    expect(warn).not.toHaveBeenCalled()
  })

  it('are told by an engine with no base theme too, where it reads the text of a theme', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const cache = createCache({ prefix: 'm', sheet: createMemorySheet(), hasDevChecks: true })
    const engine = createLazyEngine<{ layers: { modal: number } }>({ cache })
    engine.readThemeText({ layers: val({ modal: 100 }) })
    expect(warnings()).toEqual([
      '[m] "layers" is marked val (a mark of val(), asIs(), fallback() or variable()), but the theme did not go through defineTheme, so the mark is ignored. Call defineTheme on the theme, or give the path its mode in $modes.',
    ])
  })
})
