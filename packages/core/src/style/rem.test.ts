import { rem } from './rem'

describe('rem', () => {
  it('writes a number as a length in rem', () => {
    expect(rem(14)).toBe('14rem')
    expect(rem(1.5)).toBe('1.5rem')
    expect(rem(-2)).toBe('-2rem')
    expect(rem(0)).toBe('0rem')
  })

  it('throws a TypeError for a value that is not a number', () => {
    expect(() => rem('1' as never)).toThrow(
      new TypeError('rem(): a value must be a number, got string')
    )
  })

  it('throws a RangeError for a value that is not finite', () => {
    expect(() => rem(Number.NaN)).toThrow(new RangeError('rem(): a value must be finite, got NaN'))
    expect(() => rem(Infinity)).toThrow(RangeError)
  })
})
