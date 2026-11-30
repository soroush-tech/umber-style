import { resetForTests as core } from '@umber-style/core/testing'
import { resetForTests } from './testing'

describe('the testing entry', () => {
  it('is the resetForTests of the core', () => {
    expect(resetForTests).toBe(core)
  })
})
