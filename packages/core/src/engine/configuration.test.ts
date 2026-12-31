import {
  createConfiguration,
  isSameConfiguration,
  pickServerTheme,
  readConfigurationOptions,
  readConfigurationUse,
  resetConfiguration,
  type ConfigurationHooks,
} from './configuration'
import { asIs, defineTheme } from '../theme'
import { tellChoice } from '../theme/choiceListeners'

beforeEach(() => {
  resetConfiguration()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('isSameConfiguration', () => {
  it('is true for the same values, objects of the same contents and lists', () => {
    expect(isSameConfiguration({}, {})).toBe(true)
    expect(
      isSameConfiguration(
        {
          prefix: 'a',
          theme: { palette: { primary: '#000' }, space: [0, 4] },
          modes: { x: 'val' },
        },
        { prefix: 'a', theme: { palette: { primary: '#000' }, space: [0, 4] }, modes: { x: 'val' } }
      )
    ).toBe(true)
  })

  it('is false for another value, other keys, another length or an object against a list', () => {
    expect(isSameConfiguration({ prefix: 'a' }, { prefix: 'b' })).toBe(false)
    expect(isSameConfiguration({ prefix: 'a' }, { theme: {} })).toBe(false)
    expect(isSameConfiguration({ prefix: 'a' }, { prefix: 'a', theme: {} })).toBe(false)
    expect(isSameConfiguration({ space: [0, 4] }, { space: [0, 4, 8] })).toBe(false)
    expect(isSameConfiguration({ space: [] }, { space: {} })).toBe(false)
    expect(isSameConfiguration({ space: [0] }, { space: 0 })).toBe(false)
  })

  it('leaves out a key that holds undefined', () => {
    expect(isSameConfiguration({ prefix: 'a', theme: undefined }, { prefix: 'a' })).toBe(true)
  })

  it('compares a function by its source text', () => {
    const make = () => (props: { x: number }) => props.x + 1
    const other = () => (props: { x: number }) => props.x + 2
    expect(isSameConfiguration({ f: make() }, { f: make() })).toBe(true)
    expect(isSameConfiguration({ f: make() }, { f: other() })).toBe(false)
    expect(isSameConfiguration({ f: make() }, { f: 1 })).toBe(false)
  })

  it('compares the plugins by their names, which a bundle cannot change', () => {
    const first = { name: 'rtl', declaration: () => undefined }
    const again = { name: 'rtl', declaration: () => [] }
    expect(isSameConfiguration({ plugins: [first] }, { plugins: [again] })).toBe(true)
    expect(isSameConfiguration({ plugins: [first] }, { plugins: [{ ...first, name: 'x' }] })).toBe(
      false
    )
    expect(isSameConfiguration({ plugins: [first] }, { plugins: [] })).toBe(false)
  })

  it('compares a cache by its key, and any other object that is no literal by identity', () => {
    expect(
      isSameConfiguration({ cache: { prefix: 'k' } }, { cache: { prefix: 'k', other: 1 } })
    ).toBe(true)
    expect(isSameConfiguration({ cache: { prefix: 'k' } }, { cache: { prefix: 'j' } })).toBe(false)
    const engine = new Map()
    expect(isSameConfiguration({ engine }, { engine })).toBe(true)
    expect(isSameConfiguration({ engine }, { engine: new Map() })).toBe(false)
  })

  it('reads the $modes of a theme: a defined theme is not the same as an undefined copy', () => {
    const defined = () => ({ theme: defineTheme({ bp: asIs({ md: 600 }) }) })
    expect(isSameConfiguration(defined(), defined())).toBe(true)
    expect(isSameConfiguration(defined(), { theme: { bp: { md: 600 } } })).toBe(false)
  })

  it('ends the walk of a theme that refers to itself', () => {
    const first: Record<string, unknown> = { a: 1 }
    first.self = first
    const second: Record<string, unknown> = { a: 1 }
    second.self = second
    expect(isSameConfiguration({ theme: first }, { theme: second })).toBe(true)
  })
})

/** A configuration over hooks that count what they are asked. */
function setup(isBound = false) {
  let bound = isBound
  const hooks: ConfigurationHooks = {
    isBound: () => bound,
    replace: vi.fn(() => {
      bound = false
    }),
  }
  const configuration = createConfiguration<{ prefix?: string; theme?: object; engine?: object }>(
    hooks
  )
  return {
    hooks,
    configuration,
    bind: () => {
      bound = true
    },
  }
}

describe('createConfiguration', () => {
  it('holds no options until configure, then the options given', () => {
    const { configuration } = setup()
    expect(configuration.read()).toEqual({})
    expect(configuration.isConfigured).toBe(false)
    configuration.set({ prefix: 'a' })
    expect(configuration.read()).toEqual({ prefix: 'a' })
    expect(configuration.isConfigured).toBe(true)
  })

  it('gives the options to a plain read, with no style and no hook', () => {
    expect(readConfigurationOptions()).toEqual({})
    setup().configuration.set({ prefix: 'a' })
    expect(readConfigurationOptions()).toEqual({ prefix: 'a' })
  })

  it('throws on the first call once the style is bound', () => {
    const { configuration } = setup(true)
    expect(() => configuration.set({ prefix: 'a' })).toThrow(
      'configure must be called before the default style is used.'
    )
    expect(configuration.isConfigured).toBe(false)
  })

  it('does nothing for the same options by value, in any environment', () => {
    for (const env of ['production', 'development', 'test']) {
      vi.stubEnv('NODE_ENV', env)
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { configuration, hooks } = setup()
      configuration.set({ prefix: 'a', theme: { x: 1 } })
      expect(() => configuration.set({ prefix: 'a', theme: { x: 1 } })).not.toThrow()
      expect(warn).not.toHaveBeenCalled()
      expect(hooks.replace).not.toHaveBeenCalled()
    }
  })

  it('throws "configure was already called." for other options in test', () => {
    vi.stubEnv('NODE_ENV', 'test')
    const { configuration, hooks } = setup()
    configuration.set({ prefix: 'a' })
    expect(() => configuration.set({ prefix: 'b' })).toThrow('configure was already called.')
    expect(configuration.read()).toEqual({ prefix: 'a' })
    expect(hooks.replace).not.toHaveBeenCalled()
  })

  it('keeps the first options for other options in production, with no throw, no warning and no replace', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { configuration, hooks, bind } = setup()
    const first = { prefix: 'a' }
    configuration.set(first)
    bind()
    expect(() => configuration.set({ prefix: 'b' })).not.toThrow()
    expect(configuration.read()).toBe(first)
    expect(warn).not.toHaveBeenCalled()
    expect(hooks.replace).not.toHaveBeenCalled()
  })

  it('keeps the first theme in production when a second bundle gives the same function minified otherwise', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { configuration, hooks } = setup()
    type Props = { theme: { x: string } }
    const first = { theme: { button: { style: (e: Props) => e.theme.x } } }
    configuration.set(first)
    expect(() =>
      configuration.set({ theme: { button: { style: (t: Props) => t.theme.x } } })
    ).not.toThrow()
    expect(configuration.read()).toBe(first)
    expect(warn).not.toHaveBeenCalled()
    expect(hooks.replace).not.toHaveBeenCalled()
  })

  it('keeps the first engine in production when a second bundle gives another instance of its class', () => {
    vi.stubEnv('NODE_ENV', 'production')
    class Engine {}
    const { configuration } = setup()
    const first = { engine: new Engine() }
    configuration.set(first)
    expect(() => configuration.set({ engine: new Engine() })).not.toThrow()
    expect(configuration.read()).toBe(first)
  })

  it('keeps the first options with no NODE_ENV', () => {
    vi.stubEnv('NODE_ENV', undefined)
    const { configuration } = setup()
    configuration.set({ prefix: 'a' })
    expect(() => configuration.set({ prefix: 'b' })).not.toThrow()
    expect(configuration.read()).toEqual({ prefix: 'a' })
  })

  it('keeps the first options with no process at all, as a browser bundle has none', () => {
    // NODE_ENV says test, which throws, so only the missing process makes the first call win.
    vi.stubEnv('NODE_ENV', 'test')
    const { configuration } = setup()
    configuration.set({ prefix: 'a' })
    vi.stubGlobal('process', undefined)
    try {
      configuration.set({ prefix: 'b' })
    } finally {
      vi.unstubAllGlobals()
    }
    expect(configuration.read()).toEqual({ prefix: 'a' })
  })

  it('keeps the first options when process has no env, whatever NODE_ENV says', () => {
    const { configuration } = setup()
    configuration.set({ prefix: 'a' })
    vi.stubGlobal('process', {})
    try {
      configuration.set({ prefix: 'b' })
    } finally {
      vi.unstubAllGlobals()
    }
    expect(configuration.read()).toEqual({ prefix: 'a' })
  })

  it('compares and replaces where process exists with NODE_ENV development, whatever else it holds', () => {
    // A bundler's replacement leaves the text development and no process at all; that case is proven in
    // the browser by e2e/dev-tests/hot-configure.spec.ts. Here a process that says development.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { configuration } = setup()
    configuration.set({ prefix: 'a' })
    vi.stubGlobal('process', { env: { NODE_ENV: 'development' } })
    try {
      configuration.set({ prefix: 'b' })
    } finally {
      vi.unstubAllGlobals()
    }
    expect(configuration.read()).toEqual({ prefix: 'b' })
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('throws on the first call once the style is bound in production too', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const { configuration } = setup(true)
    expect(() => configuration.set({ prefix: 'a' })).toThrow(
      'configure must be called before the default style is used.'
    )
  })

  it('replaces the options with one warning in development, and lets the style bind again', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { configuration, hooks, bind } = setup()
    configuration.set({ prefix: 'a' })
    bind()
    configuration.set({ prefix: 'b' })
    expect(configuration.read()).toEqual({ prefix: 'b' })
    expect(hooks.replace).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toMatch(/configure was called again with other options/)
  })

  it('replaces an edited function of the theme in development, as a hot reload gives it', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { configuration, hooks, bind } = setup()
    type Props = { theme: { x: string; y: string } }
    configuration.set({ theme: { button: { style: (props: Props) => props.theme.x } } })
    bind()
    const edited = { theme: { button: { style: (props: Props) => props.theme.y } } }
    configuration.set(edited)
    expect(configuration.read()).toBe(edited)
    expect(hooks.replace).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('shares one configuration between every style that asks: a call through one configures them all', () => {
    const first = setup()
    const second = setup()
    first.configuration.set({ prefix: 'shared' })
    expect(second.configuration.read()).toEqual({ prefix: 'shared' })
    expect(second.configuration.isConfigured).toBe(true)
    expect(() => second.configuration.set({ prefix: 'shared' })).not.toThrow()
    expect(() => second.configuration.set({ prefix: 'other' })).toThrow(
      'configure was already called.'
    )
  })

  it('throws on the first call when any one of the styles is bound, not only the one that calls', () => {
    const idle = setup()
    setup(true)
    expect(() => idle.configuration.set({ prefix: 'a' })).toThrow(
      'configure must be called before the default style is used.'
    )
  })

  it('shares the configuration with a copy of the module that is loaded again', async () => {
    vi.resetModules()
    const copy = await import('./configuration')
    const { configuration } = setup()
    configuration.set({ prefix: 'one' })
    const other = copy.createConfiguration<{ prefix?: string }>({
      isBound: () => false,
      replace: () => undefined,
    })
    expect(other.read()).toEqual({ prefix: 'one' })
    expect(other.isConfigured).toBe(true)
  })

  it('replaces only the styles that are bound when other options replace the first ones', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const bound = setup()
    const idle = setup()
    bound.configuration.set({ prefix: 'a' })
    bound.bind()
    bound.configuration.set({ prefix: 'b' })
    expect(bound.hooks.replace).toHaveBeenCalledTimes(1)
    expect(idle.hooks.replace).not.toHaveBeenCalled()
  })
})

describe('the cache of each style', () => {
  type Cached = { cache?: { prefix: string }; engine?: { cache: { prefix: string } }; x?: number }
  const style = () =>
    createConfiguration<Cached>({ isBound: () => false, replace: () => undefined })
  const engineOf = (prefix: string) => ({ cache: { prefix } })

  it('is the cache of the call of that style, beside the options of the first call', () => {
    const [first, second, idle] = [style(), style(), style()]
    const options = { cache: { prefix: 'a' }, x: 1 }
    const again = { cache: { prefix: 'a' }, x: 1 }
    first.set(options)
    second.set(again)
    expect(first.read()).toBe(options)
    expect(second.read()).toEqual(options)
    expect(second.read().cache).toBe(again.cache)
    // One object for every read, and the options of the program are those of the first call.
    expect(second.read()).toBe(second.read())
    expect(idle.read()).toBe(options)
    expect(readConfigurationOptions()).toBe(options)
  })

  it('stays that of the first call of a style, however often it calls', () => {
    const only = style()
    const options = { cache: { prefix: 'a' } }
    only.set(options)
    only.set({ cache: { prefix: 'a' } })
    expect(only.read()).toBe(options)
  })

  it('is an engine of its own too, of the same prefix, in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const [first, second] = [style(), style()]
    const own = engineOf('a')
    first.set({ engine: engineOf('a') })
    second.set({ engine: own })
    expect(second.read().engine).toBe(own)
  })

  it('is not one of another prefix, and none is added or taken away, in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const [first, other, none] = [style(), style(), style()]
    const options = { cache: { prefix: 'a' } }
    first.set(options)
    other.set({ cache: { prefix: 'b' }, engine: engineOf('a') })
    none.set({})
    expect(other.read()).toBe(options)
    expect(none.read()).toBe(options)

    resetConfiguration()
    first.set({})
    other.set({ cache: { prefix: 'a' } })
    expect(other.read()).toEqual({})
  })

  it('goes with the options when other options replace them, or a reset forgets them', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const [first, second] = [style(), style()]
    first.set({ cache: { prefix: 'a' } })
    second.set({ cache: { prefix: 'a' } })
    const other = { cache: { prefix: 'a' }, x: 2 }
    first.set(other)
    expect(second.read()).toBe(other)

    resetConfiguration()
    expect(second.read()).toEqual({})
  })
})

describe('resetConfiguration', () => {
  it('forgets the options, accepts a first call again, and unbinds every style', () => {
    const first = setup()
    const second = setup()
    first.configuration.set({ prefix: 'a' })
    vi.mocked(first.hooks.replace).mockClear()
    resetConfiguration()
    expect(second.configuration.read()).toEqual({})
    expect(second.configuration.isConfigured).toBe(false)
    expect(first.hooks.replace).toHaveBeenCalledTimes(1)
    expect(second.hooks.replace).toHaveBeenCalled()
    expect(() => second.configuration.set({ prefix: 'b' })).not.toThrow()
  })
})

describe('the plugins that take theme choices', () => {
  const hooks: ConfigurationHooks = { isBound: () => false, replace: () => {} }

  /** A plugin that takes theme choices, and what it took. */
  function createTaker(name = 'taker') {
    const takeThemeChoice = vi.fn()
    return { plugin: { name, declaration: () => undefined, takeThemeChoice }, takeThemeChoice }
  }

  it('are told of a choice from configure on, until resetConfiguration', () => {
    const { plugin, takeThemeChoice } = createTaker()
    tellChoice('key', 'dark')
    createConfiguration(hooks).set({ plugins: [plugin] })
    tellChoice('key', 'light')
    resetConfiguration()
    tellChoice('key', 'dark')
    expect(takeThemeChoice.mock.calls).toEqual([['key', 'light']])
  })

  it('are those of the second configure that replaces the first in development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const first = createTaker('first')
    const second = createTaker('second')
    const configuration = createConfiguration(hooks)
    configuration.set({ plugins: [first.plugin] })
    configuration.set({ plugins: [second.plugin] })
    tellChoice('key', 'dark')
    expect(first.takeThemeChoice).not.toHaveBeenCalled()
    expect(second.takeThemeChoice).toHaveBeenCalledOnce()
    configuration.set({})
    tellChoice('key', 'light')
    expect(second.takeThemeChoice).toHaveBeenCalledOnce()
  })

  it('stay those of the first configure where a later call changes nothing', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const first = createTaker('first')
    const second = createTaker('second')
    const configuration = createConfiguration(hooks)
    configuration.set({ plugins: [first.plugin] })
    configuration.set({ plugins: [second.plugin] })
    tellChoice('key', 'dark')
    expect(first.takeThemeChoice).toHaveBeenCalledOnce()
    expect(second.takeThemeChoice).not.toHaveBeenCalled()
  })
})

describe('readConfigurationUse', () => {
  it('is one record for the program, and resetConfiguration clears it', () => {
    expect(readConfigurationUse()).toEqual({})
    readConfigurationUse().remBase = 16
    expect(readConfigurationUse()).toEqual({ remBase: 16 })
    resetConfiguration()
    expect(readConfigurationUse()).toEqual({})
  })
})

describe('pickServerTheme', () => {
  it('gives serverTheme, else its deprecated alias theme, else nothing', () => {
    const serverTheme = { a: 1 }
    const theme = { a: 2 }
    expect(pickServerTheme({ serverTheme })).toBe(serverTheme)
    expect(pickServerTheme({ theme })).toBe(theme)
    expect(pickServerTheme({})).toBeUndefined()
  })

  it('prefers serverTheme when both are given, and warns in development only', () => {
    const serverTheme = { a: 1 }
    const theme = { a: 2 }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubEnv('NODE_ENV', 'production')
    expect(pickServerTheme({ serverTheme, theme })).toBe(serverTheme)
    expect(warn).not.toHaveBeenCalled()
    vi.stubEnv('NODE_ENV', 'development')
    expect(pickServerTheme({ serverTheme, theme })).toBe(serverTheme)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toMatch(/both serverTheme and theme/)
  })

  it('does not warn where there is no process to read NODE_ENV from', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubGlobal('process', undefined)
    try {
      expect(pickServerTheme({ serverTheme: { a: 1 }, theme: { a: 2 } })).toEqual({ a: 1 })
    } finally {
      vi.unstubAllGlobals()
    }
    expect(warn).not.toHaveBeenCalled()
  })

  it('warns once for one set of options, however often a style reads it', () => {
    const options = { serverTheme: { a: 1 }, theme: { a: 2 } }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubEnv('NODE_ENV', 'development')
    pickServerTheme(options)
    pickServerTheme(options)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
