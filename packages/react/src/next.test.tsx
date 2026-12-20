import { renderToStaticMarkup } from 'react-dom/server'
import { StyleRegistry } from './next'

vi.mock('next/navigation', () => ({ useServerInsertedHTML: () => undefined }))

const MESSAGE =
  '@umber-style/react/next is deprecated and will be removed in 1.0: install @umber-style/next and import StyleRegistry from @umber-style/next instead.'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

/** The calls that carry the deprecation: reloading the modules makes the core warn about its two copies too. */
const deprecations = (warn: { mock: { calls: unknown[][] } }) =>
  warn.mock.calls.filter(([text]) => text === MESSAGE)

/** The entry as a new program loads it: the warning has not been given yet. */
async function load() {
  vi.resetModules()
  return (await import('./next')).StyleRegistry
}

describe('@umber-style/react/next, deprecated until 1.0', () => {
  it('renders its children like the registry', () => {
    expect(renderToStaticMarkup(<StyleRegistry>x</StyleRegistry>)).toBe('x')
  })

  it('does not warn when it is only imported', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubEnv('NODE_ENV', 'development')
    await load()
    expect(deprecations(warn)).toHaveLength(0)
  })

  it('warns once in development, the first time it renders', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubEnv('NODE_ENV', 'development')
    const Deprecated = await load()
    renderToStaticMarkup(<Deprecated>a</Deprecated>)
    renderToStaticMarkup(<Deprecated>b</Deprecated>)
    expect(deprecations(warn)).toHaveLength(1)
  })

  it('does not warn in production', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubEnv('NODE_ENV', 'production')
    const Deprecated = await load()
    renderToStaticMarkup(<Deprecated>a</Deprecated>)
    expect(deprecations(warn)).toHaveLength(0)
  })
})
