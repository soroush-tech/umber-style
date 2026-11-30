import { createCache, createMemorySheet } from './cache'
import { createEngine } from './createEngine'
import { mergeTheme } from './themeInput'
import { asIs, fallback, val, variable } from './tokenMarks'
import type { StyleInput } from './types'

/** An engine of `theme`, over a memory sheet, and what its rules say. */
function setup<T extends object>(theme: T) {
  const sheet = createMemorySheet()
  const cache = createCache({ prefix: 'm', sheet, hasPruning: false, hasLayers: false })
  const engine = createEngine(theme, { prefix: 'm', cache })
  /** The rule of a component with `style`. */
  const ruleOf = (style: unknown) => {
    const className = engine.createStyler({}, [style as StyleInput]).getClassName({})
    return sheet.rules.find((rule) => rule.includes(`.${className}{`)) as string
  }
  return { engine, ruleOf }
}

describe('the modes of the marks, in a rule and in the real values', () => {
  const theme = {
    palette: variable({ primary: '#0b57d0' }),
    soft: fallback({ tone: '#eee' }),
    layers: val({ modal: 100 }),
    settings: asIs({ depth: 3 }),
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
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 'm', sheet, hasPruning: false, hasLayers: false })
    const old = createEngine(plain, {
      prefix: 'm',
      cache,
      modes: { layers: 'inline', settings: 'raw' },
    })
    const current = createEngine(plain, {
      prefix: 'm',
      cache: createCache({
        prefix: 'm',
        sheet: createMemorySheet(),
        hasPruning: false,
        hasLayers: false,
      }),
      modes: { layers: 'val', settings: 'asIs' },
    })
    const keys = createEngine(plain, {
      prefix: 'm',
      cache: createCache({
        prefix: 'm',
        sheet: createMemorySheet(),
        hasPruning: false,
        hasLayers: false,
      }),
      rawKeys: ['layers', 'settings'],
    })
    expect(old.refs).toEqual(current.refs)
    expect(old.refs).toEqual(keys.refs)
    expect(old.readThemeText(plain).names).toEqual(current.readThemeText(plain).names)
    expect(old.readThemeText(plain).names).toEqual(keys.readThemeText(plain).names)
  })
})

describe('a mark in a nested provider theme and in a merge', () => {
  it('is inherited by path, and kept by an unmarked copy of the theme', () => {
    const base = { ds: asIs({ gap: 1, inner: variable({ color: '#111' }) }), other: { a: 1 } }
    const { engine } = setup(base)
    const nested = mergeTheme(base, { ds: { gap: 2, inner: { color: '#222' } } })
    const copy = JSON.parse(JSON.stringify(nested)) as typeof base
    expect(engine.createThemeView(nested).ds.gap).toBe(2)
    expect(engine.createThemeView(copy).ds.gap).toBe(2)
    expect(engine.createThemeView(copy).ds.inner.color).toBe('var(--m-ds-inner-color)')
    expect(engine.readThemeText(copy).names).toEqual(['--m-ds-inner-color', '--m-other-a'])
  })
})

describe('the marked paths of an engine, as plain data', () => {
  it('gives the paths it has seen marked, and teaches another engine, whose themes then read the same modes', () => {
    const theme = {
      palette: { primary: '#111' },
      ds: asIs({ gap: 1, inner: variable({ color: '#222' }) }),
    }
    const { engine } = setup(theme)
    expect(engine.readMarks()).toEqual({ ds: 'asIs', 'ds.inner': 'variable' })
    // What crossed from a server as plain data has lost its marks.
    const plain = JSON.parse(JSON.stringify(theme)) as typeof theme
    const lost = setup(plain).engine
    expect(lost.readThemeText(plain).names).toEqual([
      '--m-palette-primary',
      '--m-ds-gap',
      '--m-ds-inner-color',
    ])
    const learned = setup(plain).engine
    learned.learnMarks(engine.readMarks())
    expect(learned.readThemeText(plain).names).toEqual([
      '--m-palette-primary',
      '--m-ds-inner-color',
    ])
    expect(learned.createThemeView(plain).ds.gap).toBe(1)
    expect(learned.createThemeView(plain).ds.inner.color).toBe('var(--m-ds-inner-color)')
  })

  it('makes the tokens again for the base theme when it learns a mark it did not have', () => {
    const plain = { palette: { primary: '#111' }, ds: { gap: 1 } }
    const { engine } = setup(plain)
    expect(engine.refs.ds.gap).toBe('var(--m-ds-gap)')
    engine.learnMarks({ ds: 'asIs' })
    expect(engine.refs.ds.gap).toBe(1)
    // A mark it knows already changes nothing.
    engine.learnMarks({ ds: 'asIs' })
    expect(engine.refs.ds.gap).toBe(1)
    expect(engine.readMarks()).toEqual({ ds: 'asIs' })
  })
})

describe('a mark is no key', () => {
  it('shows in no key of a theme, in no JSON and in no variable', () => {
    const theme = { palette: variable({ primary: '#111' }), ds: asIs({ gap: 1 }) }
    const { engine } = setup(theme)
    expect(Object.keys(theme)).toEqual(['palette', 'ds'])
    expect(Object.keys(theme.ds)).toEqual(['gap'])
    expect(JSON.stringify(theme)).toBe('{"palette":{"primary":"#111"},"ds":{"gap":1}}')
    expect(engine.readThemeText(theme).names).toEqual(['--m-palette-primary'])
    expect(Object.getOwnPropertySymbols(engine.refs)).toEqual([])
  })
})
