import { createCache, createMemorySheet } from '../cache'
import { createEngine, createLazyEngine } from './createEngine'
import type { EngineOptions } from '../types'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

/** An engine of `theme` with the development checks, over a memory sheet. */
function setup<T extends object>(theme: T, options: EngineOptions = {}) {
  const cache = createCache({ prefix: 'k', sheet: createMemorySheet(), hasDevChecks: true })
  return createEngine(theme, { cache, ...options })
}

/** What the warning for the token at `path` says. */
const message = (path: string, keyword: string, name: string) =>
  `[k] The token "${path}" is the CSS-wide keyword ${keyword}, which a variable takes as itself (${name}: ${keyword} would make var(${name}) the value of ${name} on the parent), so it is written as itself and gets no variable: the mode variable or fallback that $modes or modes gave it does nothing. Leave the mode out, or use val.`

const KEYWORDS = ['inherit', 'initial', 'unset', 'revert', 'revert-layer']

describe('a token whose value is a CSS-wide keyword', () => {
  it.each(KEYWORDS)('is written as itself, with no variable and no warning: %s', (keyword) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const theme = { text: { inherit: keyword, primary: '#111111' } }
    const engine = setup(theme)
    expect(engine.refs.text.inherit).toBe(keyword)
    expect(engine.refs.text.primary).toBe('var(--k-text-primary)')
    const { declarations, names } = engine.readThemeText(theme)
    expect(names).toEqual(['--k-text-primary'])
    expect(declarations).toContain('--k-text-primary:#111111')
    expect(warn).not.toHaveBeenCalled()
  })

  it.each(KEYWORDS)('is told about once for its path when modes ask a variable: %s', (keyword) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const theme = { text: { inherit: keyword, primary: '#111111' } }
    const engine = setup(theme, { modes: { 'text.inherit': 'variable' } })
    engine.declareRoot(theme)
    engine.themeClass({ text: { inherit: keyword } })
    expect(engine.refs.text.inherit).toBe(keyword)
    expect(warn.mock.calls).toEqual([[message('text.inherit', keyword, '--k-text-inherit')]])
  })

  it('is told about when $modes asked a variable or a fallback, in any letter case and with white space', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const engine = setup({
      $modes: { a: 'variable', b: 'fallback', c: 'variable' },
      a: { x: ' Inherit ' },
      b: { y: 'REVERT-LAYER' },
      c: { z: 'inherited', w: 'unset 1', v: 0 },
    })
    expect(engine.refs.a.x).toBe(' Inherit ')
    expect(engine.refs.b.y).toBe('REVERT-LAYER')
    expect(engine.refs.c.z).toBe('var(--k-c-z)')
    expect(warn.mock.calls).toEqual([
      [message('a.x', 'inherit', '--k-a-x')],
      [message('b.y', 'revert-layer', '--k-b-y')],
    ])
  })

  it('is told about in a theme other than the base one, by the path', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const engine = setup({ $modes: { text: 'variable' }, text: { muted: '#666666' } })
    expect(warn).not.toHaveBeenCalled()
    engine.themeClass({ text: { muted: 'initial' } })
    engine.readThemeText({ text: { muted: 'initial' } })
    expect(warn.mock.calls).toEqual([[message('text.muted', 'initial', '--k-text-muted')]])
  })

  it('is told about with no base theme, where the text of a theme is read', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const cache = createCache({ prefix: 'k', sheet: createMemorySheet(), hasDevChecks: true })
    const engine = createLazyEngine<{ text: { muted: string } }>({ cache })
    const theme = { $modes: { text: 'variable' }, text: { muted: 'unset' } }
    engine.readThemeText(theme)
    engine.createThemeView(theme)
    expect(warn.mock.calls).toEqual([[message('text.muted', 'unset', '--k-text-muted')]])
  })

  it('is not told about in a val or an asIs mode, whose value is no variable', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const theme = {
      text: { inherit: 'inherit' },
      color: { current: 'inherit' },
      $modes: { more: 'val', other: 'asIs' },
      more: { a: 'initial' },
      other: { b: 'unset' },
    }
    const engine = setup(theme, { modes: { 'text.inherit': 'asIs', color: 'val' } })
    engine.declareRoot(theme)
    expect(engine.refs.text.inherit).toBe('inherit')
    expect(warn).not.toHaveBeenCalled()
  })

  it('is not told about without the development checks', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const theme = { $modes: { text: 'variable' }, text: { inherit: 'inherit' } }
    const cache = createCache({ prefix: 'k', sheet: createMemorySheet() })
    const engine = createEngine(theme, { cache })
    engine.declareRoot(theme)
    expect(engine.refs.text.inherit).toBe('inherit')
    expect(warn).not.toHaveBeenCalled()
  })
})
