import { hold } from './index'

describe('hold', () => {
  it('is the timing function that holds a value until the next keyframe', () => {
    expect(hold).toBe('steps(1, end)')
  })
})
