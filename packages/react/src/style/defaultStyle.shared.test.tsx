import { createCache, createMemorySheet } from '@umber-style/core'
import { createDefaultStyle as createClientStyle } from './defaultStyle'
import { createDefaultStyle as createServerStyle } from './defaultStyle.server'
import { resetForTests } from '../testing'

const light = { palette: { primary: '#0000ff', onPrimary: '#ffffff' }, space: [0, 4, 8] }
const other = { palette: { primary: '#ff0000', onPrimary: '#000000' }, space: [0, 2, 4] }

describe('one configure for the client build and the server components build', () => {
  it('gives both the prefix and serverTheme from one call, through either of them', () => {
    const client = createClientStyle()
    const server = createServerStyle()
    server.configure({ prefix: 'one', serverTheme: light })
    expect(client.getEngine().cache.prefix).toBe('one')
    expect(server.getEngine().cache.prefix).toBe('one')
    expect(client.getEngine().givenTheme).toBe(light)
    expect(server.useTheme()).toBe(light)
  })

  it('does nothing when the other build repeats the same options, and throws for other options', () => {
    const client = createClientStyle()
    const server = createServerStyle()
    const options = () => ({
      prefix: 'twice',
      cache: createCache({ prefix: 'twice', sheet: createMemorySheet() }),
      serverTheme: light,
    })
    client.configure(options())
    expect(() => server.configure(options())).not.toThrow()
    expect(() => server.configure({ ...options(), serverTheme: other })).toThrow(
      'configure was already called.'
    )
  })

  it('throws a first configure once either build was used', () => {
    const client = createClientStyle()
    const server = createServerStyle()
    client.getEngine()
    expect(() => server.configure({ prefix: 'late' })).toThrow(
      'configure must be called before the default style is used.'
    )
    resetForTests()
    expect(() => server.configure({ prefix: 'late' })).not.toThrow()
  })

  it('binds both builds again in development when other options replace the first ones', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const client = createClientStyle()
    const server = createServerStyle()
    client.configure({ prefix: 'hot-a', serverTheme: light })
    client.getEngine()
    server.getEngine()
    server.configure({ prefix: 'hot-b', serverTheme: other })
    expect(client.getEngine().cache.prefix).toBe('hot-b')
    expect(server.getEngine().cache.prefix).toBe('hot-b')
    expect(server.useTheme()).toBe(other)
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('reads the options of a default style made after configure ran, as a second copy of the package is', () => {
    createClientStyle().configure({ prefix: 'early', serverTheme: light })
    const lateCopy = createClientStyle()
    expect(lateCopy.getEngine().cache.prefix).toBe('early')
    expect(lateCopy.getEngine().givenTheme).toBe(light)
  })

  it('is cleared by resetForTests, and every style binds again with what is configured next', () => {
    const client = createClientStyle()
    client.configure({ prefix: 'before', serverTheme: light })
    expect(client.getEngine().cache.prefix).toBe('before')
    resetForTests()
    client.configure({ prefix: 'after' })
    expect(client.getEngine().cache.prefix).toBe('after')
    expect(client.getEngine().givenTheme).toBeUndefined()
  })
})
