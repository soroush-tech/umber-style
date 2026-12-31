// @vitest-environment jsdom
import type { Sheet } from '@umber-style/core'
import {
  createConfiguredEngine,
  createLazyStyled,
  readStyledDefinition,
} from '@umber-style/core/internal'
import { createPlanStamp } from './basePlan'
import type { compiled as Compiled } from './runtime'

/** The run time as a page loads it: nothing registered, no cache connected. */
async function load() {
  vi.resetModules()
  return import('./runtime')
}

/** The engine of a default style configured with the plugin, over one token. */
function setup(compiled: typeof Compiled) {
  return createConfiguredEngine({
    prefix: 'app',
    serverTheme: { palette: { primary: 'teal' } },
    plugins: [compiled()],
  })
}

const STYLE = { color: 'var(--app-palette-primary)' }

/** Empties the sides that are on `globalThis`, which outlive a load of the run time. */
function resetShared() {
  const holder = globalThis as unknown as Record<symbol, unknown>
  delete holder[Symbol.for('umber-style.linked')]
  delete holder[Symbol.for('umber-style.left-out')]
}

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production')
})

afterEach(() => {
  resetShared()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  document.adoptedStyleSheets = []
  document.head.innerHTML = ''
})

describe('registerCompiled', () => {
  it('leaves the rules of a registered class out, whether it registers before the cache is made or after', async () => {
    const { compiled, registerCompiled } = await load()
    const className = setup(compiled).css(STYLE)
    const { compiled: next, registerCompiled: register } = await load()
    for (const isBefore of [true, false]) {
      if (isBefore) register([className], [], [])
      const { css, cache } = setup(next)
      if (!isBefore) register([className], [], [])
      expect(css(STYLE)).toBe(className)
      expect(cache.getRules(className)).toEqual([])
      expect(cache.extract().css).toBe('')
      expect(cache.registered.has(className)).toBe(true)
    }
    expect(registerCompiled).not.toBe(register)
  })

  it('marks the animations as written, so that another class with one writes no @keyframes rule', async () => {
    const { compiled, registerCompiled } = await load()
    const engine = setup(compiled)
    const name = engine.keyframes({ from: { opacity: 0 } })
    registerCompiled([], [String(name)], [])
    engine.css({ animation: `${name} 1s` })
    expect(engine.cache.extract().css).not.toContain('@keyframes')
  })

  it('marks the variables as used, so that a theme class declares them', async () => {
    const { compiled, registerCompiled } = await load()
    const engine = setup(compiled)
    engine.themeClass({ palette: { primary: 'red' } })
    expect(engine.cache.extract().css).not.toContain('--app-palette-primary')
    registerCompiled([], [], ['--app-palette-primary'])
    expect(engine.cache.extract().css).toContain('--app-palette-primary:red;')
  })

  it('keeps a copy of what a server sent, without the classes of the files, also those that come later', async () => {
    const { compiled, registerCompiled } = await load()
    const [first, late, props] = ['first', 'late', 'props'].map(
      (name) => `@layer app-components{.app-${name}{margin:1px;}}`
    )
    const element = document.createElement('style')
    element.dataset.precedence = 'app'
    element.textContent = first + late + props
    document.head.append(element)
    registerCompiled(['app-first'], [], [])
    expect(setup(compiled).cache.extract().css).toBe('')
    const readCopy = () =>
      [...document.adoptedStyleSheets[0].cssRules].map(({ cssText }) => cssText)
    expect(readCopy()).toEqual([
      expect.stringContaining('.app-late'),
      expect.stringContaining('.app-props'),
    ])
    registerCompiled(['app-late'], [], [])
    expect(readCopy()).toEqual([expect.stringContaining('.app-props')])
    expect(element.textContent, 'the element is left alone').toBe(first + late + props)
  })

  it('does nothing on a server, where the cache writes every rule', async () => {
    vi.stubGlobal('document', undefined)
    const { compiled, registerCompiled } = await load()
    const before = setup(compiled)
    const className = before.css({ margin: 1 })
    registerCompiled([className], [], [])
    vi.unstubAllGlobals()
    registerCompiled([className], [], [])
    vi.stubGlobal('document', undefined)
    const { css, cache } = setup(compiled)
    css({ margin: 1 })
    expect(cache.getRules(className), 'also in a process that has a page').toEqual([
      `@layer app-components{.${className}{margin:1px;}}`,
    ])
  })
})

describe('registerLinked', () => {
  const VARIABLE = '--app-palette-primary'
  const define = () =>
    createLazyStyled(() => () => null, { tag: 'i', options: undefined, args: [STYLE] })

  /** A server with a component that has a plan, what a component with no plan makes of the same style, and its cache. */
  async function loadServer(isBefore: boolean) {
    vi.stubGlobal('document', undefined)
    const { compiled, registerLinked, withPlan } = await load()
    const className = setup((await load()).compiled).css(STYLE)
    if (isBefore) registerLinked([className], [], [VARIABLE])
    const { cache, createStyler, themeClass } = setup(compiled)
    if (!isBefore) registerLinked([className], [], [VARIABLE])
    const Card = withPlan(define(), createPlanStamp(cache) as string, className)
    const options = readStyledDefinition(Card)?.options ?? {}
    const render = (given: typeof options) => createStyler(given, [STYLE]).getClassName({})
    return { className, cache, themeClass, planned: () => render(options), plain: () => render({}) }
  }

  it('writes no rule for a component with a plan, whether it registers before the cache is made or after', async () => {
    for (const isBefore of [true, false]) {
      const { className, cache, planned } = await loadServer(isBefore)
      expect(planned()).toBe(className)
      expect(cache.getRules(className)).toEqual([])
      expect(cache.extract().css).not.toContain(className)
    }
  })

  it('writes the rule for a component with no plan and the same class, before or after the planned one', async () => {
    for (const isPlannedFirst of [true, false]) {
      const { className, cache, planned, plain } = await loadServer(true)
      const names = isPlannedFirst ? [planned(), plain()] : [plain(), planned()]
      expect(names).toEqual([className, className])
      expect(cache.getRules(className), `planned first: ${isPlannedFirst}`).toEqual([
        expect.stringContaining(`.${className}{`),
      ])
    }
  })

  it('marks the variables as used, so that a theme class declares them', async () => {
    const { themeClass, cache } = await loadServer(false)
    themeClass({ palette: { primary: 'red' } })
    expect(cache.extract().css).toContain(`${VARIABLE}:red;`)
  })

  it('reaches the cache of another copy of the run time, as the components of a server load their own', async () => {
    vi.stubGlobal('document', undefined)
    const configured = await load()
    const other = await load()
    expect(other.registerLinked).not.toBe(configured.registerLinked)
    const className = setup((await load()).compiled).css(STYLE)
    const { cache, createStyler } = setup(configured.compiled)
    other.registerLinked([className], [], [])
    const Card = other.withPlan(define(), createPlanStamp(cache) as string, className)
    const options = readStyledDefinition(Card)?.options ?? {}
    expect(createStyler(options, [STYLE]).getClassName({})).toBe(className)
    expect(cache.getRules(className)).toEqual([])
  })

  it('is registerCompiled on a page', async () => {
    const { compiled, registerLinked } = await load()
    const className = setup((await load()).compiled).css(STYLE)
    const { cache, css } = setup(compiled)
    registerLinked([className], [], [])
    expect(css(STYLE)).toBe(className)
    expect(cache.getRules(className)).toEqual([])
    expect(Reflect.get(globalThis, Symbol.for('umber-style.linked'))).toBeUndefined()
  })
})

describe('leaveOut', () => {
  const THEMED = { ...STYLE, animation: 'fade 1s' }

  it('leaves the styles of the files named out of what a server writes, called before the cache is made or after', async () => {
    vi.stubGlobal('document', undefined)
    for (const isBefore of [true, false]) {
      resetShared()
      const { compiled, leaveOut } = await load()
      const names = createConfiguredEngine({ prefix: 'app' })
      const [held, other] = [names.css(THEMED), names.css({ margin: 1 })]
      const styles = {
        'a.css': { classes: [held], keyframes: ['fade'], variables: ['--app-palette-primary'] },
        'b.css': { classes: [other], keyframes: [], variables: [] },
      }
      if (isBefore) leaveOut(styles, ['a.css', 'none.css'])
      const { cache, css, themeClass } = setup(compiled)
      if (!isBefore) leaveOut(styles, ['a.css', 'none.css'])
      expect([css(THEMED), css({ margin: 1 })]).toEqual([held, other])
      themeClass({ palette: { primary: 'red' } })
      cache.insertOnce('@keyframes:fade', ['@keyframes fade{}'])
      const text = cache.extract().css
      expect(text).not.toContain(held)
      expect(text).not.toContain('@keyframes')
      expect(text, 'a file that was not named').toContain(other)
      expect(text, 'the theme has the variables that the file reads').toContain(
        '--app-palette-primary:red;'
      )
    }
  })

  it('reaches the cache of another copy of the run time, called before the cache is made or after', async () => {
    vi.stubGlobal('document', undefined)
    for (const isBefore of [true, false]) {
      resetShared()
      const configured = await load()
      const other = await load()
      expect(other.leaveOut).not.toBe(configured.leaveOut)
      const className = createConfiguredEngine({ prefix: 'app' }).css(STYLE)
      const styles = { 'a.css': { classes: [className], keyframes: [], variables: [] } }
      if (isBefore) other.leaveOut(styles, ['a.css'])
      const { cache, css } = setup(configured.compiled)
      if (!isBefore) other.leaveOut(styles, ['a.css'])
      expect(css(STYLE)).toBe(className)
      expect(cache.getRules(className), `called before: ${isBefore}`).toEqual([])
    }
  })

  it('does nothing in a browser, where the code of the build registers the files', async () => {
    const { compiled, leaveOut } = await load()
    const { cache, css } = setup(compiled)
    const className = setup(compiled).css({ margin: 1 })
    leaveOut({ 'a.css': { classes: [className], keyframes: [], variables: [] } }, ['a.css'])
    css({ margin: 1 })
    expect(cache.getRules(className)).toHaveLength(1)
  })
})

describe('withPlan', () => {
  const define = (options?: { name: string; target?: string }) =>
    createLazyStyled(() => () => null, { tag: 'i', options, args: [{ top: 1 }] })

  it('gives the component a copy of its options with the plan under one key, and returns it', async () => {
    const { withPlan } = await load()
    const options = { name: 'Card' }
    for (const given of [options, undefined]) {
      const Card = define(given)
      expect(withPlan(Card, 'stamp', 'app-root-1', 1)).toBe(Card)
      const planned = readStyledDefinition(Card)?.options as Record<symbol, unknown>
      expect(Object.keys(planned)).toEqual(Object.keys(given ?? {}))
      expect(Object.getOwnPropertySymbols(planned).map((key) => planned[key])).toEqual([
        { stamp: 'stamp', leading: 'app-root-1', propsFrom: 1 },
      ])
    }
    expect(Object.getOwnPropertySymbols(options), 'the options of the app are left alone').toEqual(
      []
    )
  })

  it('leaves anything else as it is', async () => {
    const { withPlan } = await load()
    const other = () => null
    expect(withPlan(other, 'stamp', 'app-root-1')).toBe(other)
    expect(Reflect.ownKeys(other).sort()).toEqual(['length', 'name'])
    expect(withPlan(undefined, 'stamp', 'app-root-1')).toBeUndefined()
  })

  it('gives the class of the build where the class is registered, and is ignored where it is not', async () => {
    const { compiled, registerCompiled, withPlan } = await load()
    const { cache, createStyler } = setup(compiled)
    const read = vi.fn(() => 1)
    const style = {
      get top() {
        return read()
      },
    }
    const className = setup(compiled).css({ top: 1 })
    const Card = withPlan(define(), createPlanStamp(cache) as string, className)
    const options = readStyledDefinition(Card)?.options ?? {}
    expect(createStyler(options, [style]).getClassName({})).toBe(className)
    expect(read).toHaveBeenCalled()
    read.mockClear()
    registerCompiled([className], [], [])
    expect(createStyler(options, [style]).getClassName({})).toBe(className)
    expect(read).not.toHaveBeenCalled()
  })
})

describe('the sheet of compiled()', () => {
  const OPTIONS = { prefix: 'app', nonce: undefined, onReject: undefined }
  const ask = async (page = document) => (await load()).compiled().createSheet?.(page, OPTIONS)

  it('is an adopted one in a production build', async () => {
    expect((await ask())?.document).toBe(document)
  })

  it('is left to the engine where the page has no adopted style sheets', async () => {
    expect(await ask({} as Document)).toBeUndefined()
  })

  it('is left to the engine in development, and where nothing says which build it is', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    expect(await ask()).toBeUndefined()
    const { compiled } = await load()
    vi.stubGlobal('process', undefined)
    const sheet = compiled().createSheet?.(document, OPTIONS)
    vi.unstubAllGlobals()
    expect(sheet).toBeUndefined()
  })

  it('is the only one that is given the rules of a server', async () => {
    const { compiled } = await load()
    const plugin = compiled()
    const [own, other] = [document, document].map((page) => plugin.createSheet?.(page, OPTIONS))
    const text = '@layer app-components{.app-a{margin:1px;}}'
    plugin.takeServerRules?.([{ text, classes: ['app-a'] }], { ...(own as Sheet) })
    expect(document.adoptedStyleSheets).toHaveLength(0)
    plugin.takeServerRules?.([{ text, classes: ['app-a'] }], other as Sheet)
    expect(document.adoptedStyleSheets).toHaveLength(2)
  })

  it('changes no declaration', async () => {
    const { compiled } = await load()
    expect(compiled().declaration('margin-left', '4px', '.a')).toBeUndefined()
  })
})
