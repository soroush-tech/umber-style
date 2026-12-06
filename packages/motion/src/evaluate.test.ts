import type { Easing } from './easing'
import { evaluate } from './evaluate'

describe('evaluate', () => {
  it('clamps the time to 0..1 but not the answer', () => {
    const overshoot = { kind: 'bezier', x1: 0.3, y1: 2, x2: 0.7, y2: 2 } as const
    expect(evaluate(overshoot, -1)).toBe(0)
    expect(evaluate(overshoot, 2)).toBe(1)
    expect(evaluate(overshoot, 0.5)).toBeGreaterThan(1)
  })

  it('pins a bezier at its ends and follows the diagonal for linear', () => {
    const diagonal = { kind: 'bezier', x1: 0, y1: 0, x2: 1, y2: 1 } as const
    expect(evaluate(diagonal, 0)).toBe(0)
    expect(evaluate(diagonal, 1)).toBe(1)
    expect(evaluate(diagonal, 0.3)).toBeCloseTo(0.3, 12)
  })

  it('reads ease-in-out as symmetric about the middle', () => {
    expect(evaluate('ease-in-out', 0.5)).toBeCloseTo(0.5, 12)
  })

  it('holds until the end', () => {
    expect(evaluate({ kind: 'hold' }, 0.99)).toBe(0)
    expect(evaluate({ kind: 'hold' }, 1)).toBe(1)
  })

  it('jumps as steps do at each position', () => {
    expect(evaluate({ kind: 'steps', count: 4, position: 'jump-end' }, 0.3)).toBe(0.25)
    expect(evaluate({ kind: 'steps', count: 4, position: 'jump-start' }, 0.3)).toBe(0.5)
    expect(evaluate({ kind: 'steps', count: 4, position: 'jump-both' }, 0.3)).toBe(0.4)
    expect(evaluate({ kind: 'steps', count: 4, position: 'jump-none' }, 0.3)).toBeCloseTo(1 / 3, 12)
    expect(evaluate({ kind: 'steps', count: 4, position: 'jump-end' }, 1)).toBe(1)
  })

  it('takes the value before a jump when approached from below', () => {
    const easing = { kind: 'steps', count: 4, position: 'jump-end' } as const
    expect(evaluate(easing, 0.5)).toBe(0.5)
    expect(evaluate(easing, 0.5, true)).toBe(0.25)
    expect(evaluate(easing, 0.3, true)).toBe(0.25)
  })

  it('reads a linear ramp along the chord of its segment', () => {
    const points = [
      { value: 0, at: 0 },
      { value: 1, at: 0.5 },
      { value: 0, at: 1 },
    ]
    expect(evaluate({ kind: 'linear', points }, 0.25)).toBe(0.5)
    expect(evaluate({ kind: 'linear', points }, 0.75)).toBe(0.5)
  })

  it('extrapolates the first and last segments of a ramp that does not span 0..1', () => {
    const points = [
      { value: 0, at: 0.25 },
      { value: 1, at: 0.75 },
    ]
    expect(evaluate({ kind: 'linear', points }, 0)).toBe(-0.5)
    expect(evaluate({ kind: 'linear', points }, 1)).toBe(1.5)
  })

  it('lets the later of two points sharing an input win', () => {
    const points = [
      { value: 0, at: 0 },
      { value: 0.2, at: 0.5 },
      { value: 0.8, at: 0.5 },
      { value: 1, at: 1 },
    ]
    expect(evaluate({ kind: 'linear', points }, 0.5)).toBe(0.8)
  })

  it('reads a ramp of one point, and of none', () => {
    expect(evaluate({ kind: 'linear', points: [{ value: 0.7, at: 0.5 }] }, 0.2)).toBe(0.7)
    expect(evaluate({ kind: 'linear', points: [] }, 0.2)).toBe(0)
  })

  it('arrives exactly on the end value of every physics kind', () => {
    expect(evaluate({ kind: 'spring', stiffness: 100, damping: 10, mass: 1 }, 1)).toBe(1)
    expect(evaluate({ kind: 'bounce', bounces: 3, damping: 30, mass: 1 }, 1)).toBe(1)
    expect(evaluate({ kind: 'wiggle', wiggles: 3, damping: 30, mass: 1 }, 1)).toBe(0)
    expect(evaluate({ kind: 'overshoot', damping: 30, mass: 1 }, 1)).toBe(1)
  })

  it('lets an underdamped spring pass 1 and an overshoot pass it once', () => {
    const peak = (easing: Easing): number =>
      Math.max(...Array.from({ length: 101 }, (_, index) => evaluate(easing, index / 100)))
    expect(peak({ kind: 'spring', stiffness: 100, damping: 5, mass: 1 })).toBeGreaterThan(1)
    expect(peak({ kind: 'overshoot', damping: 20, mass: 1 })).toBeGreaterThan(1)
    expect(peak({ kind: 'bounce', bounces: 3, damping: 20, mass: 1 })).toBeLessThanOrEqual(1)
  })

  it('settles critically damped and overdamped springs from below, without passing 1', () => {
    const critical = { kind: 'spring', stiffness: 100, damping: 20, mass: 1 } as const
    const overdamped = { kind: 'spring', stiffness: 100, damping: 60, mass: 1 } as const
    for (const easing of [critical, overdamped]) {
      expect(evaluate(easing, 0)).toBeCloseTo(0, 12)
      expect(evaluate(easing, 0.5)).toBeLessThan(1)
      expect(evaluate(easing, 0.5)).toBeGreaterThan(0.5)
    }
  })

  it('accepts CSS text', () => {
    expect(evaluate('steps(4, jump-end)', 0.3)).toBe(0.25)
    expect(evaluate('linear(0, 1)', 0.25)).toBe(0.25)
  })

  it('throws a TypeError for text that is not an easing', () => {
    expect(() => evaluate('wobble', 0.5)).toThrow(TypeError)
    expect(() => evaluate('wobble', 0.5)).toThrow('Not an easing: wobble')
  })
})
