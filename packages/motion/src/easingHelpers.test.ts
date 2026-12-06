import { anticipate, mirrorEasing, reverseEasing } from './easingHelpers'
import { evaluate } from './evaluate'
import { easeIn, easeInBack, easeInOut, springs } from './presets'

describe('reverseEasing', () => {
  it('turns the control points of a cubic bezier about the centre', () => {
    expect(reverseEasing('cubic-bezier(0.42, 0, 1, 1)')).toBe('cubic-bezier(0, 0, 0.58, 1)')
    expect(reverseEasing(easeIn)).toBe('cubic-bezier(0, 0, 0.58, 1)')
    expect(reverseEasing('cubic-bezier(0.36, 0, 0.66, -0.56)')).toBe(
      'cubic-bezier(0.34, 1.56, 0.64, 1)'
    )
  })

  it('samples any other easing into linear() as 1 - e(1 - t)', () => {
    const reversed = reverseEasing('steps(4, jump-end)')
    expect(reversed).toMatch(/^linear\(0 0%, /)
    for (const t of [0.05, 0.3, 0.6, 0.95]) {
      expect(evaluate(reversed, t)).toBeCloseTo(1 - evaluate('steps(4, jump-end)', 1 - t), 1)
    }
    expect(evaluate(reverseEasing(springs.snap), 0.5)).toBeCloseTo(
      1 - evaluate(springs.snap, 0.5),
      2
    )
  })

  it('returns the same string for the same easing', () => {
    expect(reverseEasing('steps(1, end)')).toBe(reverseEasing('steps(1, end)'))
  })

  it('throws a RangeError for text that is not an easing', () => {
    expect(() => reverseEasing('ease-fast')).toThrow(RangeError)
  })
})

describe('mirrorEasing', () => {
  it('makes an in-easing in-out: e(2t)/2, then 1 - e(2 - 2t)/2', () => {
    const mirrored = mirrorEasing(easeIn)
    expect(mirrored).toMatch(/^linear\(0 0%, .* 1 100%\)$/)
    expect(evaluate(mirrored, 0.5)).toBeCloseTo(0.5, 3)
    for (const t of [0.1, 0.3, 0.7, 0.9]) {
      const expected = t < 0.5 ? evaluate(easeIn, 2 * t) / 2 : 1 - evaluate(easeIn, 2 - 2 * t) / 2
      expect(evaluate(mirrored, t)).toBeCloseTo(expected, 2)
    }
  })

  it('leaves an in-out symmetric about the centre', () => {
    expect(evaluate(mirrorEasing(easeInOut), 0.25)).toBeCloseTo(
      1 - evaluate(mirrorEasing(easeInOut), 0.75),
      2
    )
  })

  it('throws a RangeError for text that is not an easing', () => {
    expect(() => mirrorEasing('nope')).toThrow(RangeError)
  })
})

describe('anticipate', () => {
  it('pulls back first, passes the middle, and ends at 1', () => {
    expect(anticipate).toMatch(/^linear\(0 0%, .* 1 100%\)$/)
    expect(evaluate(anticipate, 0)).toBe(0)
    expect(evaluate(anticipate, 1)).toBe(1)
    expect(evaluate(anticipate, 0.25)).toBeLessThan(0)
    expect(evaluate(anticipate, 0.25)).toBeCloseTo(0.5 * evaluate(easeInBack, 0.5), 3)
    expect(evaluate(anticipate, 0.5)).toBeCloseTo(0.5, 3)
    expect(evaluate(anticipate, 0.75)).toBeCloseTo(0.5 * (2 - 2 ** -5), 3)
  })
})
