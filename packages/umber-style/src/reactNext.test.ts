// @vitest-environment node
import * as binding from '@umber-style/next'
import * as next from './react-next'

describe('umber-style/react/next', () => {
  it('is the registry of @umber-style/next, the same component', () => {
    expect(Object.keys(next)).toEqual(['StyleRegistry'])
    expect(next.StyleRegistry).toBe(binding.StyleRegistry)
  })
})
