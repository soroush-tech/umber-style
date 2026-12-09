import { createConfiguration, type ConfigurationHooks } from './engine'
import { themeSwitch } from './theme'
import { resetForTests } from './testing'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  resetForTests()
})

describe('resetForTests', () => {
  it('forgets the options of configure and unbinds the default styles', () => {
    const hooks: ConfigurationHooks = { isBound: () => false, replace: vi.fn() }
    const configuration = createConfiguration<{ prefix?: string }>(hooks)
    configuration.set({ prefix: 'a' })
    resetForTests()
    expect(configuration.isConfigured).toBe(false)
    expect(configuration.read()).toEqual({})
    expect(hooks.replace).toHaveBeenCalled()
    expect(() => configuration.set({ prefix: 'b' })).not.toThrow()
  })

  it('forgets the names that theme switches hold', () => {
    themeSwitch.register('panel', { names: ['dark'], storageKey: 'k' })
    vi.stubGlobal('localStorage', { setItem: () => undefined })
    themeSwitch.set('panel', 'dark')
    resetForTests()
    expect(themeSwitch.read('panel')).toBeUndefined()
  })

  it('throws in production, and changes nothing', () => {
    const configuration = createConfiguration<{ prefix?: string }>({
      isBound: () => false,
      replace: () => undefined,
    })
    configuration.set({ prefix: 'a' })
    vi.stubEnv('NODE_ENV', 'production')
    expect(() => resetForTests()).toThrow(/resetForTests is for tests/)
    expect(configuration.read()).toEqual({ prefix: 'a' })
  })

  it('runs where there is no process', () => {
    vi.stubGlobal('process', undefined)
    expect(() => resetForTests()).not.toThrow()
  })
})
