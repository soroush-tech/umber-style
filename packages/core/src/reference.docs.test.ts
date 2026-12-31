// @vitest-environment jsdom
// The examples of the reference pages (`*.docs.md`) of the core, one region each.
import {
  add,
  alpha,
  at,
  type CachePlugin,
  compileRules,
  createCache,
  createDomSheet,
  createEngine,
  createLazyEngine,
  createMemorySheet,
  createStyleTag,
  createTokens,
  defineTheme,
  divide,
  em,
  extractPageStyleParts,
  extractPageStyles,
  findEntryCache,
  findMissingPaths,
  findMissingStyles,
  globalStyles,
  isAlphaColor,
  isSheetEntry,
  isThemedSheet,
  keyframes,
  markValue,
  mergeDeep,
  mergeStyles,
  ms,
  multiply,
  negate,
  px,
  readLabel,
  readState,
  rem,
  setNonceSource,
  state,
  subtract,
  themeAttributes,
  themeScript,
  turn,
  val,
  variable,
  asIs,
  fallback,
} from './index'
import { resetForTests } from './testing'

const theme = { palette: { primary: '#0000ff' }, space: [0, 4, 8] }

describe('the examples of the reference pages of the core', () => {
  it('createEngine', () => {
    // #region engine
    const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8] }
    const engine = createEngine(theme, { prefix: 'app' })

    const button = engine.css({ color: engine.refs.palette.primary, padding: engine.refs.space[2] })
    const themeClass = engine.themeClass(theme, 'light')
    // #endregion
    expect(button).toMatch(/^app-/)
    expect(themeClass).toContain('app-boundary app-scheme-light')
  })

  it('createLazyEngine', () => {
    // #region lazy
    const engine = createLazyEngine<{ space: number[] }>({ prefix: 'lazy' })
    const before = engine.hasTheme // false
    engine.setTheme({ space: [0, 4] })
    const gap = engine.refs.space[1] // 'var(--lazy-space-1)'
    // #endregion
    expect(before).toBe(false)
    expect(gap).toBe('var(--lazy-space-1)')
  })

  it('sheet entries', () => {
    const engine = createEngine(theme, { prefix: 'sheet' })
    // #region sheet
    const sheet = engine.createSheet((view) => ({ box: { padding: view.space[2] } }))
    const plain = engine.createSheet({ title: { fontSize: 18 } })

    const themed = isThemedSheet(sheet) // true
    const { box } = sheet.resolve()
    const entry = isSheetEntry(box) // true
    const owner = findEntryCache([plain.title]) // engine.cache
    // #endregion
    expect([themed, entry, owner]).toEqual([true, true, engine.cache])
  })

  it('createCache', () => {
    // #region cache
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 'app', sheet })
    const name = cache.css({ color: 'red' }, { margin: 0 })

    const { css, ids } = cache.extract()
    // #endregion
    expect(ids).toContain(name)
    expect(css).toContain(`.${name}{color:red;margin:0;}`)
    expect(sheet.rules).toHaveLength(2)
  })

  it('createCache with onInsert', () => {
    // #region insert
    const written: string[] = []
    const cache = createCache({
      sheet: createMemorySheet(),
      onInsert: (name) => written.push(name),
    })
    const name = cache.css({ color: 'red' })
    // #endregion
    expect(written).toEqual(['css-layers', name])
  })

  it('createDomSheet', () => {
    const frame = document.body.appendChild(document.createElement('iframe'))
    const iframe = { contentDocument: frame.contentDocument! }
    // #region dom-sheet
    const sheet = createDomSheet('frame', iframe.contentDocument.head)
    const cache = createCache({ prefix: 'frame', sheet })
    cache.css({ color: 'red' })
    // #endregion
    expect(iframe.contentDocument.head.querySelector('style[data-style="frame"]')).not.toBeNull()
    frame.remove()
  })

  it('extractPageStyles', () => {
    const engine = createEngine(theme, { prefix: 'page' })
    // #region page
    const used = engine.css({ color: engine.refs.palette.primary })
    const themeClass = engine.themeClass(theme)
    const html = `<p class="${themeClass} ${used}">Hello</p>`

    const { tag } = extractPageStyles(engine.cache, html)
    const { global, classes } = extractPageStyleParts(engine.cache, html)
    const all = createStyleTag(engine.cache, { nonce: 'r4nd0m' })
    // #endregion
    expect(tag).toContain(global.css + classes.css)
    expect(all).toContain(' nonce="r4nd0m"')
  })

  it('setNonceSource', () => {
    const headers = async () => new Headers({ 'x-nonce': 'abc' })
    // #region nonce
    setNonceSource(async () => (await headers()).get('x-nonce') ?? undefined)
    // #endregion
    setNonceSource(undefined)
  })

  it('mergeStyles and compileRules', () => {
    // #region merge
    const merged = mergeStyles([
      { label: 'card', color: 'red', '&:hover': { opacity: 0.5 } },
      { label: 'link', color: 'blue', '&:hover': { color: 'navy' } },
    ])
    const label = readLabel(merged) // 'card-link'
    const rules = compileRules('.box', merged)
    // ['.box{color:blue;}', '.box:hover{opacity:0.5;color:navy;}']
    // #endregion
    expect(label).toBe('card-link')
    expect(rules).toEqual(['.box{color:blue;}', '.box:hover{opacity:0.5;color:navy;}'])
  })

  it('markValue', () => {
    // #region mark
    const value = markValue('add', { name: 'b' }, undefined, {
      finish: ({ fontFamily, '--add': _value, ...rest }) => ({
        ...rest,
        fontFamily: `${String(fontFamily)}, b`,
      }),
    })
    const cache = createCache({ sheet: createMemorySheet() })
    const name = cache.css({ fontFamily: 'A', '--add': value as never })
    // #endregion
    expect(cache.getRules(name).join('')).toContain('font-family:A, b;')
  })

  it('a cache plugin', () => {
    // #region plugin
    const upper: CachePlugin = {
      name: 'upper',
      declaration: (property, value) =>
        property === 'color' && typeof value === 'string'
          ? [property, value.toUpperCase()]
          : undefined,
    }
    // #endregion
    expect(upper.declaration('color', 'red', '.a')).toEqual(['color', 'RED'])
    expect(upper.declaration('margin', '0', '.a')).toBeUndefined()
  })

  it('units', () => {
    // #region units
    const gap = px(4) // '4px'
    const steps = rem(0.5, 1) // ['0.5rem', '1rem']
    const tracking = em(-0.05) // '-0.05em'
    const duration = ms(200) // '200ms'
    const angle = turn(0.25) // '0.25turn'
    // #endregion
    expect([gap, steps, tracking, duration, angle]).toEqual([
      '4px',
      ['0.5rem', '1rem'],
      '-0.05em',
      '200ms',
      '0.25turn',
    ])
  })

  it('arithmetic', () => {
    // #region arithmetic
    const double = multiply('var(--space-2)', 2) // 'calc(var(--space-2) * 2)'
    const half = divide('16px', 2) // '8px'
    const sum = add('var(--space-2)', 4) // 'calc(var(--space-2) + 4px)'
    const rest = subtract('100%', '2rem') // 'calc(100% - 2rem)'
    const pull = negate('var(--space-2)') // 'calc(var(--space-2) * -1)'
    // #endregion
    expect([double, half, sum, rest, pull]).toEqual([
      'calc(var(--space-2) * 2)',
      '8px',
      'calc(var(--space-2) + 4px)',
      'calc(100% - 2rem)',
      'calc(var(--space-2) * -1)',
    ])
  })

  it('alpha', () => {
    // #region alpha
    const soft = alpha('#ff0000', 0.5)
    const cache = createCache({ sheet: createMemorySheet() })
    const name = cache.css({ color: soft })
    // color:rgba(255, 0, 0, 0.5);color:color-mix(in srgb, #ff0000 50%, transparent);

    const isMix = isAlphaColor(soft) // true
    const border = `1px solid ${soft}` // the color-mix() form alone
    // #endregion
    expect(cache.getRules(name).join('')).toContain(
      'color:rgba(255, 0, 0, 0.5);color:color-mix(in srgb, #ff0000 50%, transparent);'
    )
    expect(isMix).toBe(true)
    expect(border).toBe('1px solid color-mix(in srgb, #ff0000 50%, transparent)')
  })

  it('keyframes', () => {
    const engine = createEngine(theme, { prefix: 'kf' })
    // #region keyframes
    const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'fade' })
    const pulse = keyframes([
      { offset: 0, opacity: 0.5, easing: 'ease-in' },
      { offset: 1, opacity: 1 },
    ])
    const box = engine.css({ animation: `${fade} 1s, ${pulse} 2s infinite` })
    // #endregion
    expect(fade).toMatch(/^fade-/)
    expect(engine.cache.getAnimations(box)).toEqual([fade, pulse])
  })

  it('globalStyles', () => {
    const engine = createEngine(theme, { prefix: 'gl' })
    // #region global
    const base = globalStyles<typeof theme>((refs) => ({
      body: { margin: 0, color: refs.palette.primary },
      '@font-face': { fontFamily: 'Brand', src: 'url(brand.woff2)' },
    }))

    const release = engine.insertGlobal(base)
    release()
    // #endregion
    expect(base.id).toMatch(/^global-/)
    expect(base.styles).toBeUndefined()
  })

  it('state keys and at', () => {
    // #region state
    const cache = createCache({ sheet: createMemorySheet() })
    const name = cache.css({
      [state('pressed')]: { opacity: 0.8 },
      ...at('@media (min-width: 40em)', { padding: 16 }),
    })
    const read = readState(state('pressed')) // 'pressed'
    // #endregion
    expect(read).toBe('pressed')
    expect(cache.getRules(name).join('')).toContain(`.${name}:active{opacity:0.8;}`)
    expect(cache.getRules(name).join('')).toContain('@media (min-width: 40em)')
  })

  it('defineTheme and the marks', () => {
    // #region define
    const theme = defineTheme({
      palette: { primary: '#1b5fd1' },
      zIndex: val({ modal: 1300 }),
      grid: asIs({ columns: 12 }),
      space: variable({ small: '4px' }),
      font: fallback({ body: 'serif' }),
    })
    const modes = theme.$modes
    // { zIndex: 'val', grid: 'asIs', space: 'variable', font: 'fallback' }
    // #endregion
    expect(modes).toEqual({ zIndex: 'val', grid: 'asIs', space: 'variable', font: 'fallback' })
  })

  it('createTokens and mergeDeep', () => {
    // #region tokens
    const theme = { palette: { primary: 'blue', text: 'black' }, space: [0, 4] }
    const tokens = createTokens(theme, { prefix: 'ds' })

    const color = tokens.refs.palette.primary // 'var(--ds-palette-primary)'
    const declared = tokens.declare({ space: [0, 8] }) // { '--ds-space-0': '0', '--ds-space-1': '8px' }
    const merged = mergeDeep(theme, { palette: { primary: 'navy' } })
    const missing = findMissingPaths(theme, ['palette.primary', 'palette.accent']) // ['palette.accent']
    // #endregion
    expect(color).toBe('var(--ds-palette-primary)')
    expect(declared).toEqual({ '--ds-space-0': '0', '--ds-space-1': '8px' })
    expect(merged.palette).toEqual({ primary: 'navy', text: 'black' })
    expect(missing).toEqual(['palette.accent'])
  })

  it('themeScript and themeAttributes', () => {
    // #region script
    const options = { names: ['light', 'dark'], system: true }

    const script = themeScript(options) // put it in a <script> in the <head>
    const attributes = themeAttributes({ ...options, choices: { 'umber-theme': 'dark' } })
    // { 'data-theme': 'dark' }
    // #endregion
    expect(script).toContain('localStorage.getItem')
    expect(attributes).toEqual({ 'data-theme': 'dark' })
  })

  it('findMissingStyles', () => {
    const style = document.head.appendChild(document.createElement('style'))
    style.dataset.style = 'app'
    document.body.innerHTML = '<p id="title" class="app-nothing">Hello</p>'
    // #region missing
    const problems = findMissingStyles(document, { prefix: 'app' })
    const kinds = problems.map(({ kind, name, element }) => [kind, name, element])
    // [['class-without-rule', 'app-nothing', 'p[title]']]
    // #endregion
    expect(kinds).toEqual([['class-without-rule', 'app-nothing', 'p[title]']])
    style.remove()
    document.body.innerHTML = ''
  })
})

describe('resetForTests', () => {
  // #region reset
  afterEach(() => resetForTests())
  // #endregion

  it('runs after each test', () => {
    expect(resetForTests).not.toThrow()
  })
})
