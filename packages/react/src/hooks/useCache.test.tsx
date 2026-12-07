import { render } from '@testing-library/react'
import { createCache, createMemorySheet, type Cache } from '@umber-style/core'
import { CacheProvider } from '../cache/CacheProvider'
import { useCache } from '../index'
import { createStyle } from '../style/createStyle'
import { createDefaultStyle } from '../style/defaultStyle'

afterEach(() => {
  document.head.innerHTML = ''
})

/** A cache over a sheet in memory. */
function makeCache(prefix: string): Cache {
  return createCache({ prefix, sheet: createMemorySheet(), hasDevChecks: false })
}

describe('useCache', () => {
  it('gives the cache of the engine of the style where no provider is above', () => {
    const style = createStyle({}, { prefix: 'uca' })
    let seen: Cache | undefined
    function Probe() {
      seen = style.useCache()
      return null
    }
    render(<Probe />)
    expect(seen).toBe(style.engine.cache)
    expect(seen?.prefix).toBe('uca')
  })

  it('reads the cache of the subtree that a component is in, as the docs show', () => {
    const cache = makeCache('ucr')
    let written: string | undefined
    // region: use-cache
    function Probe() {
      const cache = useCache()
      written = cache.prefix // the cache that styled components below the provider write into
      return null
    }
    // endregion: use-cache
    render(
      <CacheProvider value={cache}>
        <Probe />
      </CacheProvider>
    )
    expect(written).toBe('ucr')
  })

  it('gives the cache of the nearest CacheProvider, and the one above it for a sibling outside', () => {
    const style = createStyle({}, { prefix: 'ucb' })
    const provided = makeCache('ucp')
    const inner = makeCache('ucq')
    const seen: Record<string, Cache> = {}
    function Probe({ name }: { name: string }) {
      seen[name] = style.useCache()
      return null
    }
    render(
      <>
        <CacheProvider value={provided}>
          <Probe name="provided" />
          <CacheProvider value={inner}>
            <Probe name="inner" />
          </CacheProvider>
        </CacheProvider>
        <Probe name="outside" />
      </>
    )
    expect(seen.provided).toBe(provided)
    expect(seen.inner).toBe(inner)
    expect(seen.outside).toBe(style.engine.cache)
  })

  it('is forwarded by the default style to its engine, once configured', () => {
    const base = makeCache('ucd')
    const style = createDefaultStyle()
    style.configure({ cache: base })
    let seen: Cache | undefined
    function Probe() {
      seen = style.useCache()
      return null
    }
    render(<Probe />)
    expect(seen).toBe(base)
  })
})
