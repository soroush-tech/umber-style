import { bounce, cubicBezier, hold, linear, overshoot, spring, steps, wiggle } from './easingValues'
import { toCss } from './easingCss'

describe('hold', () => {
  it('is the timing function that holds a value until the next keyframe', () => {
    expect(hold).toBe('steps(1, end)')
  })
})

describe('the constructors of easing values', () => {
  it('cubicBezier is the CSS of the bezier', () => {
    expect(cubicBezier(0.25, 0.1, 0.25, 1)).toBe('cubic-bezier(0.25, 0.1, 0.25, 1)')
    expect(cubicBezier(2, 0, -1, 1)).toBe('cubic-bezier(1, 0, 0, 1)')
  })

  it('steps writes the jump-* form and takes jump-end by default', () => {
    expect(steps(4)).toBe('steps(4, jump-end)')
    expect(steps(4, 'jump-both')).toBe('steps(4, jump-both)')
  })

  it('linear takes numbers, spread evenly, or points with their input', () => {
    expect(linear([0, 0.5, 1])).toBe('linear(0 0%, 0.5 50%, 1 100%)')
    expect(linear([{ value: 0, at: 0 }, { value: 1.2, at: 0.6 }, 1])).toBe(
      'linear(0 0%, 1.2 60%, 1 100%)'
    )
  })

  it('linear throws a RangeError for fewer than two stops', () => {
    expect(() => linear([1])).toThrow(RangeError)
  })

  it('spring, bounce, wiggle and overshoot are the CSS of their easing', () => {
    expect(spring({ stiffness: 100, damping: 15, mass: 1 })).toBe(
      toCss({ kind: 'spring', stiffness: 100, damping: 15, mass: 1 })
    )
    expect(bounce({ bounces: 3, damping: 20, mass: 1 })).toBe(
      toCss({ kind: 'bounce', bounces: 3, damping: 20, mass: 1 })
    )
    expect(wiggle({ wiggles: 2, damping: 20, mass: 1 })).toBe(
      toCss({ kind: 'wiggle', wiggles: 2, damping: 20, mass: 1 })
    )
    expect(overshoot({ damping: 10, mass: 1 })).toBe(
      toCss({ kind: 'overshoot', damping: 10, mass: 1 })
    )
  })

  it('give the same string for the same arguments', () => {
    expect(spring({ stiffness: 300, damping: 30, mass: 1 })).toBe(
      spring({ stiffness: 300, damping: 30, mass: 1 })
    )
    expect(linear([0, 1])).toBe(linear([0, 1]))
  })

  it('keeps the arguments apart', () => {
    expect(cubicBezier(0, 0, 1, 1)).not.toBe(cubicBezier(0, 0, 1, 0.5))
    expect(linear([0, 1])).not.toBe(linear([{ value: 0, at: 0.2 }, 1]))
  })
})
