import { type Cache, type CacheOptions, type Sheet } from '../cacheTypes'
import type { CachePlugin, PluginSheetOptions } from '../style'
import { createPluginCache, withPlugins } from './cache'
import { findCache } from './cacheRegistry'
import { createMemorySheet } from './sheets'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.head.innerHTML = ''
})

/** A plugin named `name` that keeps every declaration, with the members in `more`. */
function createPlugin(name: string, more: Partial<CachePlugin> = {}): CachePlugin {
  return { name, declaration: () => undefined, ...more }
}

/** A page of its own, with `head` in its head: the first cache of a prefix is recorded by page. */
function createPage(head = ''): Document {
  const page = document.implementation.createHTMLDocument('')
  page.head.innerHTML = head
  return page
}

/** A sheet in memory whose `document` is `page`: it owns no style element. */
function createPageSheet(page: Document): Sheet {
  return { ...createMemorySheet(), document: page }
}

/** A cache of the prefix `u` with no layers and `plugins`. */
function setup(plugins: readonly CachePlugin[], options: CacheOptions = {}): Cache {
  return createPluginCache({ prefix: 'u', hasLayers: false, ...options }, plugins)
}

describe('createSheet of a plugin', () => {
  it('gives the cache its sheet, asked with the page and the options of the cache', () => {
    const sheet = createMemorySheet()
    const createSheet = vi.fn(() => sheet)
    const className = setup([createPlugin('sheet', { createSheet })], { nonce: 'abc' }).css({
      color: 'red',
    })
    expect(sheet.rules).toEqual([`.${className}{color:red;}`])
    expect(document.querySelectorAll('style')).toHaveLength(0)
    expect(createSheet.mock.calls).toEqual([
      [document, { prefix: 'u', nonce: 'abc', onReject: undefined }],
    ])
  })

  it('is asked in the order of the plugins, and the first sheet returned is taken', () => {
    const sheet = createMemorySheet()
    const passes = vi.fn(() => undefined)
    const late = vi.fn(createMemorySheet)
    setup([
      createPlugin('none'),
      createPlugin('passes', { createSheet: passes }),
      createPlugin('gives', { createSheet: () => sheet }),
      createPlugin('late', { createSheet: late }),
    ]).css({ color: 'red' })
    expect(passes).toHaveBeenCalledTimes(1)
    expect(sheet.rules).toHaveLength(1)
    expect(late).not.toHaveBeenCalled()
  })

  it('leaves the cache the sheet it makes for itself when every plugin passes', () => {
    setup([createPlugin('passes', { createSheet: () => undefined })]).css({ color: 'red' })
    expect(document.querySelectorAll('style[data-style="u"]')).toHaveLength(1)
  })

  it('is not asked when the options have a sheet, nor where there is no page', () => {
    const createSheet = vi.fn(createMemorySheet)
    const plugins = [createPlugin('sheet', { createSheet })]
    const sheet = createMemorySheet()
    setup(plugins, { sheet }).css({ color: 'red' })
    expect(sheet.rules).toHaveLength(1)
    vi.stubGlobal('document', undefined)
    expect(setup(plugins).document).toBeUndefined()
    expect(createSheet).not.toHaveBeenCalled()
  })

  it('is given, with the development checks, what warns once about a rule the browser rejected', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const createSheet = vi.fn((_page: unknown, _options: PluginSheetOptions) => createMemorySheet())
    setup([createPlugin('sheet', { createSheet })], { hasDevChecks: true })
    const { onReject } = createSheet.mock.calls[0][1]
    onReject?.('.u-1{color:red;}', 'bad')
    onReject?.('.u-1{color:red;}', 'bad')
    expect(warn.mock.calls).toEqual([
      ['[u] the browser rejected the rule of .u-1 (bad): it is left out.'],
    ])
  })

  it('may give a sheet with a document: the page is read, and the cache is the one of its prefix there', () => {
    const page = createPage('<style data-style="u">.u-sent{color:red;}</style>')
    vi.stubGlobal('document', page)
    const sheet = createPageSheet(page)
    const cache = setup([createPlugin('sheet', { createSheet: () => sheet })])
    expect(cache.document).toBe(page)
    expect(cache.extract().ids).toContain('u-sent')
    expect(findCache('u', page)).toBe(cache)
    cache.css({ color: 'blue' })
    expect(sheet.rules).toHaveLength(1)
    expect(page.querySelectorAll('style')).toHaveLength(1)
  })
})

describe('connect of a plugin', () => {
  it('is called once with the finished cache, after the page was read', () => {
    const page = createPage('<style data-style="u">.u-sent{color:red;}</style>')
    vi.stubGlobal('document', page)
    const seen: unknown[] = []
    const connect = vi.fn((cache: Cache) => {
      seen.push(cache.extract().ids.includes('u-sent'), findCache('u', page) === cache)
    })
    const createSheet = () => createPageSheet(page)
    const cache = setup([createPlugin('none'), createPlugin('connect', { createSheet, connect })])
    expect(connect.mock.calls).toEqual([[cache]])
    expect(connect.mock.calls[0][0]).toBe(cache)
    expect(seen).toEqual([true, true])
  })

  it('is called on a server, and for a cache with a sheet in its options', () => {
    const connect = vi.fn()
    const plugins = [createPlugin('connect', { connect })]
    setup(plugins, { sheet: createMemorySheet() })
    vi.stubGlobal('document', undefined)
    setup(plugins)
    expect(connect).toHaveBeenCalledTimes(2)
  })

  it('is not called for a view of a cache, nor for a cache given to the plugins', () => {
    const connect = vi.fn()
    const plugins = [createPlugin('connect', { connect })]
    const given = setup([])
    withPlugins(given, {}, plugins).css({ color: 'red' })
    expect(connect).not.toHaveBeenCalled()
    setup(plugins).withStyleOptions({ hasValueRepair: true }).css({ color: 'red' })
    expect(connect).toHaveBeenCalledTimes(1)
  })
})

describe('the optional members of a plugin', () => {
  it('changes neither the stamp nor the names nor the rules', () => {
    const [plain, both] = [{}, { createSheet: () => undefined, connect: () => undefined }].map(
      (more) => setup([createPlugin('same', more)])
    )
    expect(both.fingerprint).toBe(plain.fingerprint)
    expect(both.css({ color: 'red' })).toBe(plain.css({ color: 'red' }))
    expect(both.extract().css).toBe(plain.extract().css)
  })
})
