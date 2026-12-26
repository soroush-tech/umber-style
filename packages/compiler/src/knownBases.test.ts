// @vitest-environment jsdom
import {
  createCache,
  type EngineOptions,
  mergeStyles,
  type StyleInput,
  type StylerOptions,
} from '@umber-style/core'
import { createConfiguredEngine, createLiveValue, readLiveNames } from '@umber-style/core/internal'
import { type BasePlan, createPlanStamp } from './basePlan'
import { createKnownBases, PLAN, type PlannedOptions } from './knownBases'

const theme = { palette: { primary: 'teal' }, breakpoints: { md: '600px' } }
type Theme = typeof theme

/** An engine whose plugin finds the bases that are known, and what tells it of the classes of the CSS files. */
function createEngine(options: EngineOptions = {}) {
  const bases = createKnownBases()
  const engine = createConfiguredEngine<Theme>({
    prefix: 'app',
    serverTheme: theme,
    plugins: [{ name: 'known', declaration: () => undefined, findBase: bases.find }],
    ...options,
  })
  return Object.assign(engine, { mark: bases.mark, link: bases.link })
}

const readColor = vi.fn(({ theme: { palette } }: { theme: Theme }) => ({ color: palette.primary }))
const readWidth = ({ theme: { breakpoints } }: { theme: Theme }) => ({
  margin: 1,
  [`@media (min-width: ${breakpoints.md})`]: { margin: 2 },
})
const readSize = ({ size }: { size?: number }) => ({ padding: size })

/** What a build finds out about a component: its plan, and the classes of its CSS files. */
function compile(
  styles: readonly unknown[],
  options: StylerOptions = {},
  {
    propsFrom,
    inherited = [],
    isThemed = false,
    engineOptions = {},
  }: {
    propsFrom?: number
    inherited?: readonly unknown[]
    isThemed?: boolean
    engineOptions?: EngineOptions
  } = {}
) {
  const engine = createEngine(engineOptions)
  const styler = engine.createStyler(options, styles as StyleInput[], inherited as StyleInput[])
  const names = styler.getClassName({}).split(' ')
  // With no props the props class has no rule, so there is none.
  const stamp = createPlanStamp(engine.cache, isThemed ? () => engine.refs : undefined) as string
  const plan: BasePlan = { stamp, leading: names.join(' '), propsFrom }
  return { names, options: { ...options, [PLAN]: plan } as PlannedOptions, plan, engine }
}

/** An engine of the browser, whose CSS files hold `names`. */
function open(names: readonly string[], options: EngineOptions = {}) {
  const engine = createEngine(options)
  engine.mark(engine.cache, names)
  return engine
}

beforeEach(() => {
  document.head.innerHTML = ''
  readColor.mockClear()
})

describe('a component with the plan of a build', () => {
  it('has the class of the build, reads none of its styles and writes nothing', () => {
    const read = vi.fn(() => 4)
    const style = {
      get padding() {
        return read()
      },
    }
    const { names, options } = compile([style], { name: 'Card' })
    const engine = open(names)
    read.mockClear()
    const styler = engine.createStyler(options, [style])
    expect(styler.getClassName({})).toBe(names[0])
    expect(styler.getClassName({})).toBe(names[0])
    expect(engine.createStyler(options, [style]).getClassName({})).toBe(names[0])
    expect(read).not.toHaveBeenCalled()
    expect(engine.cache.extract().css).toBe('')
  })

  it('has the class of a cache that was only linked, and another component with it writes its rules', () => {
    const style = { padding: 4 }
    const { names, options } = compile([style], { name: 'Card' })
    const engine = createEngine()
    engine.link(engine.cache, names)
    expect(engine.createStyler(options, [style]).getClassName({})).toBe(names[0])
    expect(engine.cache.extract().css).toBe('')
    expect(engine.createStyler({ name: 'Card' }, [style]).getClassName({})).toBe(names[0])
    expect(engine.cache.getRules(names[0])).toHaveLength(1)
  })

  it.each([false, true])(
    'makes only the props class, the one it has without the plan (input memo: %s)',
    (hasInputMemo) => {
      const styles = [{ top: 0 }, readColor, readSize, { left: 0 }] as never
      const {
        names,
        options,
        plan,
        engine: plain,
      } = compile(
        styles,
        { name: 'Box' },
        {
          propsFrom: 3,
          isThemed: true,
        }
      )
      // The style after the function that reads props is part of the props class, also with no props.
      const known: PlannedOptions = { ...options, [PLAN]: { ...plan, leading: names[0] } }
      const engine = open([names[0]], { hasInputMemo })
      readColor.mockClear()
      const styler = engine.createStyler(known, styles)
      for (const [size, extra] of [[1], [2, 'own'], [1, { top: 9 }]] as const) {
        const expected = plain.createStyler({ name: 'Box' }, styles).getClassName({ size }, extra)
        readColor.mockClear()
        expect(styler.getClassName({ size }, extra)).toBe(expected)
        expect(styler.getHeldClass({ size }, extra).className).toBe(expected)
        expect(readColor).not.toHaveBeenCalled()
      }
      expect(engine.cache.getRules(names[0])).toEqual([])
      expect(engine.cache.extract().css).toContain('padding:2px')
    }
  )

  it('has the class of the static component it wraps in front', () => {
    const inherited = [{ top: 0 }]
    const { names, options } = compile([readSize], { name: 'Outer' }, { propsFrom: 2, inherited })
    expect(names).toHaveLength(2)
    const engine = open(names)
    const styler = engine.createStyler(options, [readSize] as never, inherited)
    expect(styler.getClassName({ size: 1 })).toMatch(new RegExp(`^${names.join(' ')} app-outer-`))
    for (const name of names) {
      expect(engine.cache.registered.get(name)).toMatchObject({ top: 0 })
      expect(engine.cache.getRules(name)).toEqual([])
    }
  })

  it('holds for a view of other token values, and not for one of another value written into a rule', () => {
    const {
      names,
      options,
      engine: plain,
    } = compile([readColor, readWidth], {}, { isThemed: true })
    const engine = open(names)
    const styler = engine.createStyler(options, [readColor, readWidth] as never)
    readColor.mockClear()
    const red = engine.createThemeView({ ...theme, palette: { primary: 'red' } })
    expect(styler.getClassName({}, undefined, red)).toBe(names[0])
    // Another component, for which the view is known already.
    const second = engine.createStyler(options, [readColor, readWidth] as never)
    expect(second.getClassName({}, undefined, red)).toBe(names[0])
    expect(readColor).not.toHaveBeenCalled()
    const wide = { ...theme, breakpoints: { md: '900px' } }
    const expected = plain
      .createStyler({}, [readColor, readWidth] as never)
      .getClassName({}, undefined, plain.createThemeView(wide))
    expect(expected).not.toBe(names[0])
    expect(styler.getClassName({}, undefined, engine.createThemeView(wide))).toBe(expected)
    expect(engine.cache.getRules(expected).join('')).toContain('900px')
  })

  it('holds for any view when its base has no function', () => {
    const { names, options } = compile([{ top: 0 }, readSize], {}, { propsFrom: 1 })
    const engine = open(names)
    const wide = engine.createThemeView({ ...theme, breakpoints: { md: '900px' } })
    const styler = engine.createStyler(options, [{ top: 0 }, readSize] as never)
    expect(styler.getClassName({ size: 1 }, undefined, wide)).toMatch(new RegExp(`^${names[0]} `))
    expect(engine.cache.getRules(names[0])).toEqual([])
  })
})

describe('the plan is not used, and the class is made and written as without it', () => {
  const styles = [readColor] as never

  it.each<[string, EngineOptions, boolean]>([
    ['in a cache that was not told of the CSS files', {}, false],
    ['with the development checks', { hasDevChecks: true }, true],
    [
      'with another base theme',
      { serverTheme: { ...theme, breakpoints: { md: '1px' } } } as never,
      true,
    ],
    ['with another option of the cache', { hasVendorPrefixes: false }, true],
  ])('%s', (_name, engineOptions, isTold) => {
    const { names, options } = compile(styles, {}, { isThemed: true })
    const engine = open(isTold ? names : [], engineOptions)
    readColor.mockClear()
    expect(engine.createStyler(options, styles).getClassName({})).toBe(names[0])
    expect(readColor).toHaveBeenCalled()
    expect(engine.cache.getRules(names[0])).toHaveLength(isTold ? 0 : 1)
  })

  it('in the cache of a provider, and in one that does not split the styles', () => {
    const { names, options } = compile([{ top: 0 }, readSize], {}, { propsFrom: 1 })
    const engine = open(names)
    const other = engine.withCache(createCache({ prefix: 'app' }))
    const props = { size: 1 }
    const list = [{ top: 0 }, readSize] as never
    expect(other.createStyler(options, list).getClassName(props)).toMatch(`${names[0]} `)
    expect(other.cache.getRules(names[0])).toHaveLength(1)
    const whole = engine.withCache(createCache({ prefix: 'app', hasBaseClass: false }))
    expect(whole.createStyler(options, list).getClassName(props)).not.toContain(names[0])
  })

  it('when its theme cannot be written as text', () => {
    const own: Record<string, unknown> = { md: '1px' }
    own.self = own
    const engineOptions = { serverTheme: { ...theme, breakpoints: own } } as never
    const { cache, refs } = createEngine(engineOptions)
    expect(createPlanStamp(cache, () => refs)).toBeUndefined()
  })
})

describe('the style of a compiled class', () => {
  /** An engine where a component with `style` has rendered with its plan, and the class. */
  function render(style: unknown, options: StylerOptions = { name: 'Card' }) {
    const compiled = compile([style], options)
    const engine = open(compiled.names)
    const className = engine.createStyler(compiled.options, [style] as never).getClassName({})
    return { ...compiled, cache: engine.cache, className }
  }

  it('is registered, and made when something reads it, in any way', () => {
    const style = { top: 0, '&:hover': { left: 1 } }
    const { cache, className, engine } = render(style)
    expect(cache.registered.has(className)).toBe(true)
    const real = engine.cache.registered.get(className)
    const read = () => render(style).cache.registered.get(className) as object
    expect(Object.keys(read())).toEqual(Object.keys(real as object))
    expect('top' in read()).toBe(true)
    expect(Reflect.get(read(), 'top')).toBe(0)
    expect(Object.getOwnPropertyDescriptor(read(), 'top')?.value).toBe(0)
    const once = read()
    expect({ ...once }).toEqual(real)
    expect(mergeStyles([once as never])).toEqual(real)
  })

  it('is merged where the class is given to another component, as without a plan', () => {
    const { cache, className, engine } = render({ top: 0, left: 1 })
    const expected = engine.cache.css(className, { left: 2 })
    expect(cache.css(className, { left: 2 })).toBe(expected)
    expect(cache.getRules(expected)).toEqual(engine.cache.getRules(expected))
    expect(cache.css(className, { left: 2 })).toBe(expected)
    expect(cache.getRules(className)).toEqual([])
  })

  it('is the style of an entry of a sheet that is the whole base', () => {
    const { card } = createEngine().createSheet({ card: { top: 3 } })
    const { cache, className } = render(card, {})
    expect(cache.registered.get(className)).toMatchObject({ top: 3 })
    expect(cache.getRules(className)).toEqual([])
  })

  it('stays the one that is registered', () => {
    const { names, options } = compile([{ top: 0 }])
    const engine = open(names)
    engine.css({ top: 0 })
    const style = engine.cache.registered.get(names[0])
    engine.createStyler(options, [{ top: 0 }]).getClassName({})
    expect(engine.cache.registered.get(names[0])).toBe(style)
  })

  it('is kept when the styles make another class than the build found', () => {
    const { names, options } = compile([{ top: 0 }])
    const engine = open(names)
    engine.createStyler(options, [{ top: 5 }]).getClassName({})
    expect(engine.cache.registered.get(names[0])).toEqual({ top: 5 })
    expect(engine.cache.registered.has(names[0])).toBe(true)
  })

  it('is read for the live values of an element, which it has none of', () => {
    createLiveValue('--app-value-1', 0)
    const { cache, className } = render({ top: 0 })
    expect(readLiveNames(cache, className)).toEqual([])
    expect(cache.getRules(className)).toEqual([])
  })
})
