import { readConfigurationUse, resetConfiguration } from './configuration'
import { createConfiguredEngine, createDeferredStyle } from './deferredStyle'
import { createEngine, createLazyEngine } from './createEngine'
import { isThemedEntry, readThemedSource } from '../sheet'

interface Options {
  prefix?: string
}

interface FakeStyle {
  tag: string
  useStyle(sheet: object): Record<string, unknown>
  css(...args: unknown[]): { name: string }
  StyleSheet: { create(styles: unknown): unknown }
  add(a: number, b: number): number
}

function createBind() {
  return vi.fn((options: Options, isConfigured: boolean): FakeStyle => ({
    tag: `${options.prefix ?? 'none'}:${isConfigured}`,
    useStyle: () => ({ box: 'entry-box' }),
    css: (...args) => ({ name: `css-${args.join(',')}` }),
    StyleSheet: {
      create: (styles) =>
        typeof styles === 'function'
          ? { prepare: () => 'prepared', resolve: () => ({ box: 'resolved-box' }) }
          : { box: 'registered-box' },
    },
    add: (a, b) => a + b,
  }))
}

beforeEach(() => {
  resetConfiguration()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('createDeferredStyle: getStyle', () => {
  it('binds on first use with the options and whether configure was called, once', () => {
    const bind = createBind()
    const style = createDeferredStyle(bind)
    expect(bind).not.toHaveBeenCalled()
    expect(style.peekStyle()).toBeUndefined()
    expect(style.getStyle().tag).toBe('none:false')
    expect(style.getStyle()).toBe(style.getStyle())
    expect(style.peekStyle()).toBe(style.getStyle())
    expect(bind).toHaveBeenCalledTimes(1)
    expect(bind).toHaveBeenCalledWith({}, false)
  })

  it('binds with the options configure gave', () => {
    const style = createDeferredStyle(createBind())
    style.configure({ prefix: 'app' })
    expect(style.readOptions()).toEqual({ prefix: 'app' })
    expect(style.getStyle().tag).toBe('app:true')
  })

  it('throws for configure after the style is bound', () => {
    const style = createDeferredStyle(createBind())
    style.getStyle()
    expect(() => style.configure({ prefix: 'late' })).toThrow('configure must be called before')
  })

  it('binds again after other options replaced the first ones in development, and counts it', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const style = createDeferredStyle(createBind())
    style.configure({ prefix: 'one' })
    const first = style.getStyle()
    expect(style.readVersion()).toBe(0)
    style.configure({ prefix: 'two' })
    expect(style.readVersion()).toBe(1)
    expect(style.peekStyle()).toBeUndefined()
    expect(style.getStyle()).not.toBe(first)
    expect(style.getStyle().tag).toBe('two:true')
  })

  it('binds again after resetConfiguration', () => {
    const style = createDeferredStyle(createBind())
    const first = style.getStyle()
    resetConfiguration()
    expect(style.readVersion()).toBe(1)
    expect(style.getStyle()).not.toBe(first)
  })
})

describe('createDeferredStyle: forward', () => {
  it('calls the member of the style, binding it first, with the arguments', () => {
    const bind = createBind()
    const add = createDeferredStyle(bind).forward('add')
    expect(bind).not.toHaveBeenCalled()
    expect(add(1, 2)).toBe(3)
    expect(bind).toHaveBeenCalledTimes(1)
  })

  it('names the function after the member', () => {
    expect(createDeferredStyle(createBind()).forward('useStyle').name).toBe('useStyle')
  })
})

describe('createDeferredStyle: css', () => {
  it('is an object made on first use, so a module can call it before configure', () => {
    const bind = createBind()
    const entry = createDeferredStyle(bind).css('a', 'b') as unknown as { name: string }
    expect(bind).not.toHaveBeenCalled()
    expect(entry.name).toBe('css-a,b')
    expect(bind).toHaveBeenCalledTimes(1)
  })
})

describe('createDeferredStyle: createSheet', () => {
  it('gives the keys of an object sheet at once, and registers it when a key is read', () => {
    const bind = createBind()
    const create = createDeferredStyle(bind).createSheet(['resolve'], {}) as (
      styles: object
    ) => Record<string, unknown>
    const sheet = create({ box: {} })
    expect(Object.keys(sheet)).toEqual(['box'])
    expect(bind).not.toHaveBeenCalled()
    expect(sheet.box).toBe('registered-box')
  })

  it('gives a sheet of a function of the theme handles that read their entry through useStyle', () => {
    const bind = createBind()
    const create = createDeferredStyle(bind).createSheet(['resolve'], {}) as (
      styles: unknown
    ) => Record<string, unknown> & { resolve(): unknown }
    const sheet = create(() => ({ box: {} }))
    expect(isThemedEntry(sheet.box)).toBe(true)
    expect(bind).not.toHaveBeenCalled()
    expect(readThemedSource(sheet.box as never)?.read()).toBe('entry-box')
    expect(sheet.resolve()).toEqual({ box: 'resolved-box' })
  })

  it('keeps the key of a handle when the binding merges a list', () => {
    const create = createDeferredStyle(createBind()).createSheet(['resolve'], {
      isMerged: true,
    }) as (styles: unknown) => { box: object }
    expect(Object.values(create(() => ({ box: {} })).box)).toEqual([null])
  })

  it('gives the sheet the functions it is asked for and no entries without them', () => {
    const create = createDeferredStyle(createBind()).createSheet(['prepare', 'resolve']) as (
      styles: unknown
    ) => { prepare(): unknown; resolve(): unknown }
    const sheet = create(() => ({ box: {} }))
    expect(sheet.prepare()).toBe('prepared')
    expect(sheet.resolve()).toEqual({ box: 'resolved-box' })
  })
})

describe('createConfiguredEngine', () => {
  it('makes an engine from the options, with the base theme', () => {
    const engine = createConfiguredEngine<{ space: number }>({
      prefix: 'cfg',
      serverTheme: { space: 1 },
    })
    expect(engine.cache.prefix).toBe('cfg')
    expect(engine.givenTheme).toEqual({ space: 1 })
  })

  it('takes theme, the deprecated name, when serverTheme is not given', () => {
    expect(createConfiguredEngine<object>({ theme: { a: 1 } }).givenTheme).toEqual({ a: 1 })
  })

  it('makes an engine with no base theme for no theme', () => {
    expect(createConfiguredEngine<object>({}).givenTheme).toBeUndefined()
  })

  it('takes the engine it is given, and gives it the base theme', () => {
    const lazy = createLazyEngine<object>()
    expect(createConfiguredEngine({ engine: lazy, serverTheme: { b: 2 } })).toBe(lazy)
    expect(lazy.givenTheme).toEqual({ b: 2 })
    const made = createEngine({ c: 3 })
    expect(createConfiguredEngine({ engine: made })).toBe(made)
  })
})

describe('createDeferredStyle: a late configure says where the default style was first used', () => {
  const late =
    'configure must be called before the default style is used. Call it in a module of its own, and import that module first in the entry.'

  /** The message of the error that `configure` of `style` throws. */
  function readLateMessage(style: { configure(options: Options): void }): string {
    try {
      style.configure({ prefix: 'late' })
    } catch (error) {
      return (error as Error).message
    }
    throw new Error('configure did not throw')
  }

  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development')
  })

  it('gives the stack of a sheet that was read', () => {
    const style = createDeferredStyle(createBind())
    const sheet = style.createSheet([])({ box: {} }) as unknown as { box: unknown }
    const readSheetAtTop = () => sheet.box
    readSheetAtTop()
    const message = readLateMessage(style)
    expect(message.startsWith(`${late}\nThe default style was first used here:\n`)).toBe(true)
    expect(message).toContain('readSheetAtTop')
    expect(message).toContain('deferredStyle.test.ts')
  })

  it('gives the stack of a member that was called, as a rendered styled component calls one', () => {
    const style = createDeferredStyle(createBind())
    const add = style.forward('add')
    const renderAtTop = () => add(1, 2)
    renderAtTop()
    expect(readLateMessage(style)).toContain('renderAtTop')
  })

  it('keeps one string: the first use of the program, whichever style and whatever comes after', () => {
    const one = createDeferredStyle(createBind())
    const two = createDeferredStyle(createBind())
    const useFirst = () => two.getStyle()
    const useLater = () => one.getStyle()
    useFirst()
    const kept = readConfigurationUse().firstUse
    useLater()
    expect(typeof kept).toBe('string')
    expect(readConfigurationUse()).toEqual({ firstUse: kept })
    expect(readLateMessage(one)).toContain('useFirst')
    expect(readLateMessage(one)).not.toContain('useLater')
  })

  it('reads a stack that is deeper than the default limit, and puts the limit back', () => {
    const limit = (Error as { stackTraceLimit?: number }).stackTraceLimit
    const style = createDeferredStyle(createBind())
    const nest = (depth: number): unknown => (depth === 0 ? style.getStyle() : nest(depth - 1))
    const useFromDeep = () => nest(20)
    useFromDeep()
    expect(readLateMessage(style)).toContain('useFromDeep')
    expect((Error as { stackTraceLimit?: number }).stackTraceLimit).toBe(limit)
  })

  it('forgets it with the configuration, for the next test file', () => {
    createDeferredStyle(createBind()).getStyle()
    resetConfiguration()
    expect(readConfigurationUse()).toEqual({})
  })

  it.each(['production', 'test'])(
    'keeps nothing when NODE_ENV is %s, and the error gives no stack',
    (env) => {
      vi.stubEnv('NODE_ENV', env)
      const style = createDeferredStyle(createBind())
      style.getStyle()
      expect(readConfigurationUse()).toEqual({})
      expect(readLateMessage(style)).toBe(late)
    }
  )
})
