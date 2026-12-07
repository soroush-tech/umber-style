// @vitest-environment jsdom
import { createCache, createMemorySheet } from '@umber-style/core'
import { hasWindow, prefersReducedMotion, withDestroy } from './driver'
import { styleValue } from './styleValue'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the helpers of the drivers', () => {
  it('knows there is a window, and whether the visitor asked for less motion', () => {
    expect(hasWindow()).toBe(true)
    // jsdom has no matchMedia.
    expect(prefersReducedMotion()).toBe(false)
    const matchMedia = vi.fn((query: string) => ({ matches: query.includes('reduce') }))
    vi.stubGlobal('matchMedia', matchMedia)
    expect(prefersReducedMotion()).toBe(true)
    matchMedia.mockReturnValue({ matches: false })
    expect(prefersReducedMotion()).toBe(false)
  })

  it('runs its cleanup before the destroy of the value', () => {
    const value = styleValue(0, {
      cache: createCache({ prefix: 'dr1', sheet: createMemorySheet() }),
    })
    const log: string[] = []
    const original = value.destroy
    value.destroy = () => {
      log.push('value')
      original()
    }
    expect(withDestroy(value, () => log.push('cleanup'))).toBe(value)
    value.destroy()
    expect(log).toEqual(['cleanup', 'value'])
  })
})
