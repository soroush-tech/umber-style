import { createCache, createPluginCache } from './cache'
import { findCache } from './cacheRegistry'
import type { Cache } from '../cacheTypes'
import { createEngine, createPluginEngine } from '../engine'
import { createStyleTag, extractPageStyleParts, extractPageStyles } from '../server'
import type { CachePlugin } from '../style'
import { createLiveValue, declareLiveValue } from '../theme/liveValue'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A stand-in for the plugin of the compiler: only its name is in the stamp. */
const compiled: CachePlugin = { name: 'compiled', declaration: () => undefined }

const MESSAGE =
  'UmberStyle: the server rendered this page with other options than the browser uses. Differing options: plugins (server: compiled, browser: ). Create the style with the same options on both sides.'

const theme = { color: { text: '#111' } }

/** Puts in the head the `<meta>` of a server that used `compiled()` with the prefix. */
function addStamp(prefix: string): void {
  vi.stubGlobal('document', undefined)
  const { fingerprint } = createPluginCache({ prefix }, [compiled])
  vi.unstubAllGlobals()
  document.head.innerHTML = `<meta name="${prefix}-options" content="${fingerprint}">`
}

/** Calls `use` twice: each call throws the whole message. */
function expectRefused(use: () => unknown): void {
  expect(use).toThrow(new Error(MESSAGE))
  expect(use).toThrow(new Error(MESSAGE))
}

describe('a cache with other options than the stamp of the server', () => {
  it('is made without an error, and can be read', () => {
    addStamp('app')
    const cache = createCache({ prefix: 'app' })
    expect(cache.prefix).toBe('app')
    expect(cache.document).toBe(document)
    expect(cache.hasLayers).toBe(true)
    expect(cache.layerOrder).toContain('@layer app-theme,')
    expect(cache.fingerprint).not.toContain('compiled')
    expect([...cache.registered]).toEqual([])
    expect([...cache.usedVariables]).toEqual([])
  })

  it('throws from every member that is a function, each time', () => {
    addStamp('app')
    const cache = createCache({ prefix: 'app' })
    const members = Object.values(cache).filter((value) => typeof value === 'function')
    expect(members).toHaveLength(28)
    for (const member of members) expectRefused(member as () => unknown)
    expect(document.querySelectorAll('style')).toHaveLength(0)
  })

  it.each<[string, (cache: Cache) => unknown]>([
    ['createEngine', (cache) => createEngine(theme, { cache })],
    [
      'createEngine with a choice of the memo',
      (cache) => createEngine(theme, { cache, hasStyleMemo: true }),
    ],
    ['an engine with plugins', (cache) => createPluginEngine({ cache }, [compiled])],
    ['extractPageStyles', (cache) => extractPageStyles(cache, '<p></p>')],
    ['extractPageStyleParts', (cache) => extractPageStyleParts(cache, '<p></p>')],
    ['createStyleTag', (cache) => createStyleTag(cache)],
    ['a live value', (cache) => declareLiveValue(cache, createLiveValue('--app-value-a', 1))],
  ])('throws at the call of %s', (_name, use) => {
    addStamp('app')
    const warn = vi.spyOn(console, 'warn')
    const cache = createCache({ prefix: 'app' })
    expectRefused(() => use(cache))
    expect(warn).not.toHaveBeenCalled()
    expect(document.querySelectorAll('style')).toHaveLength(0)
  })

  it('throws at the call that makes an engine with a cache of its own', () => {
    addStamp('app')
    expectRefused(() => createEngine(theme, { prefix: 'app' }))
  })

  it('gives the plugins neither the page nor the cache', () => {
    addStamp('app')
    document.body.innerHTML = '<style data-umber="app a">@layer app-components{.app-a{}}</style>'
    const plugin = {
      name: 'other',
      declaration: () => undefined,
      createSheet: vi.fn(),
      connect: vi.fn(),
      takeServerRules: vi.fn(),
    }
    createPluginCache({ prefix: 'app' }, [plugin])
    expect(plugin.createSheet).not.toHaveBeenCalled()
    expect(plugin.connect).not.toHaveBeenCalled()
    expect(plugin.takeServerRules).not.toHaveBeenCalled()
    expect(findCache('app', document)).toBeUndefined()
  })
})

/** The page of a server that used `compiled()`: a global rule, a class and the root theme in one style element. */
function renderPage(prefix: string): { className: string; page: string } {
  vi.stubGlobal('document', undefined)
  const engine = createPluginEngine<typeof theme>({ prefix }, [compiled])
  engine.setTheme(theme)
  engine.declareRoot(theme)
  engine.insertGlobal({ body: { margin: 0 } })
  const className = engine.css({ color: 'red' })
  const page = createStyleTag(engine.cache)
  vi.unstubAllGlobals()
  return { className, page }
}

/** Hydrates the page with the engine of the app, and gives what the page and that engine hold after. */
async function hydrate(prefix: string, order: 'alone' | 'after' | 'before') {
  const { className, page } = renderPage(prefix)
  document.head.innerHTML = page
  // As a module that is loaded before the app configures its style, or after it.
  if (order === 'before') createCache({ prefix })
  const engine = createPluginEngine<typeof theme>({ prefix, speedy: false }, [compiled])
  if (order === 'after') createCache({ prefix })
  engine.setTheme(theme)
  engine.declareRoot(theme)
  const release = engine.insertGlobal({ body: { margin: 0 } })
  expect(engine.css({ color: 'red' })).toBe(className)
  engine.css({ color: 'blue' })
  await new Promise((resolve) => setTimeout(resolve, 0))
  const written = document.documentElement.innerHTML
  release()
  const released = document.documentElement.innerHTML
  expect(findCache(prefix, document)).toBe(engine.cache)
  const named = (text: string) => text.replaceAll(prefix, 'p')
  return { written: named(written), released: named(released) }
}

describe('a page with the cache of the engine and one that nothing uses', () => {
  it.each(['before', 'after'] as const)(
    'hydrates as with the engine alone, the unused one made %s it',
    async (order) => {
      // Each run has a prefix of its own: the cache that is found for one is the first ever made.
      const alone = await hydrate(`alone-${order}`, 'alone')
      document.head.innerHTML = ''
      const both = await hydrate(`both-${order}`, order)
      expect(both).toEqual(alone)
    }
  )
})

describe('a cache with the options of the stamp', () => {
  it('takes the page over when it is made', () => {
    addStamp('app')
    document.body.innerHTML = '<style data-umber="app a">@layer app-components{.app-a{}}</style>'
    const cache = createPluginCache({ prefix: 'app' }, [compiled])
    expect(findCache('app', document)).toBe(cache)
    expect(cache.insertOnce('app-a', ['a{}'])).toBe(false)
  })
})
