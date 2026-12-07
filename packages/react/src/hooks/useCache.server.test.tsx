import { createCache, createEngine, createMemorySheet } from '@umber-style/core'
import { bindEngine } from '../style/createStyle.server'
import { configure, useCache } from '../index.server'

describe('useCache in the server components build', () => {
  it('is a plain function that returns the cache of the engine of the style', () => {
    const cache = createCache({ prefix: 'ucs', sheet: createMemorySheet() })
    const style = bindEngine(createEngine({}, { prefix: 'ucs', cache }))
    expect(style.useCache()).toBe(cache)
    expect(style.useCache()).toBe(cache)
  })

  it('is forwarded by the default style once it is configured', () => {
    configure({ prefix: 'ucd' })
    expect(useCache().prefix).toBe('ucd')
  })
})
