import createCache from '@umber-style/cache'
import { createMemorySheet } from '@umber-style/core'
import { createRegistryStore, registerTexts } from '@umber-style/react/internal'
import { renderToStaticMarkup } from 'react-dom/server'
import { renderRegistered, takeRegistered, watchCache } from './storeWriters'

const a = { href: 'rg-a', text: '.rg-a{color:red;}' }
const b = { href: 'rg-b', text: '.rg-b{color:blue;}' }

/** `run`, where there is no document, as a server render is. */
function onServer<R>(run: () => R): R {
  vi.stubGlobal('document', undefined)
  try {
    return run()
  } finally {
    vi.unstubAllGlobals()
  }
}

describe('takeRegistered', () => {
  it('gives one group for each prefix and nonce, in order, and a text with no nonce the nonce of the request', () => {
    const store = createRegistryStore()
    onServer(() => {
      registerTexts(store, 'rg', [a], undefined)
      registerTexts(store, 'other', [a], 'n2')
      registerTexts(store, 'rg', [b], 'n1')
    })
    expect(takeRegistered(store)).toEqual([
      { prefix: 'rg', nonce: 'n2', hrefs: ['rg-a'], text: a.text },
      { prefix: 'other', nonce: 'n2', hrefs: ['rg-a'], text: a.text },
      { prefix: 'rg', nonce: 'n1', hrefs: ['rg-b'], text: b.text },
    ])
    expect(takeRegistered(store)).toEqual([])
  })

  it('gives no nonce when no text of the request came with one', () => {
    const store = createRegistryStore()
    onServer(() => registerTexts(store, 'rg', [a], undefined))
    expect(takeRegistered(store)).toEqual([{ prefix: 'rg', hrefs: ['rg-a'], text: a.text }])
  })
})

describe('renderRegistered', () => {
  it('is the style elements of what is new, then nothing', () => {
    const store = createRegistryStore()
    onServer(() =>
      registerTexts(store, 'rg', [a, { href: 'rg-c', text: '.c::after{content:"</style>"}' }], 'n1')
    )
    expect(renderToStaticMarkup(<>{renderRegistered(store)}</>)).toBe(
      String.raw`<style nonce="n1" data-umber="rg rg-a rg-c" data-umber-registry="">.rg-a{color:red;}.c::after{content:"</\73 tyle>"}</style>`
    )
    expect(renderRegistered(store)).toBeNull()
  })
})

describe('watchCache', () => {
  it('registers each new group of rules of the cache with its key and nonce, wraps once, and calls the insert it wraps', () => {
    const cache = createCache({
      key: 'wc',
      nonce: 'n1',
      hasLayers: false,
      hasDevChecks: false,
      sheet: createMemorySheet(),
    })
    const seen: string[] = []
    const insert = cache.insert
    cache.insert = (...args) => {
      seen.push(args[1].name)
      insert(...args)
    }
    const first = createRegistryStore()
    const second = createRegistryStore()
    watchCache(cache, first)
    const wrapped = cache.insert
    watchCache(cache, second)
    expect(cache.insert).toBe(wrapped)
    const name = onServer(() => {
      const made = cache.css({ color: 'red' })
      cache.css({ color: 'red' })
      return made
    })
    expect(seen).toEqual([name])
    expect(first.pending).toEqual([])
    expect(second.pending).toEqual([
      { prefix: 'wc', href: name, text: `.${name}{color:red;}`, nonce: 'n1' },
    ])
    // A group the cache wrote before is not registered again.
    onServer(() => cache.insert('', { name, styles: 'x' }, cache.sheet, true))
    expect(second.pending).toHaveLength(1)
  })
})
