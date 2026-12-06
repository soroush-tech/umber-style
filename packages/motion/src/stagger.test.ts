import {
  createCache,
  createLazyEngine,
  createMemorySheet,
  type WebStyleObject,
} from '@umber-style/core'
import { cubicBezier } from './easingValues'
import { stagger } from './stagger'

/** The orders of the design studio's `staggerSteps`, for counts 1 to 6. */
const STUDIO: Record<'first' | 'last' | 'center', number[][]> = {
  first: [[0], [0, 1], [0, 1, 2], [0, 1, 2, 3], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]],
  last: [[0], [1, 0], [2, 1, 0], [3, 2, 1, 0], [4, 3, 2, 1, 0], [5, 4, 3, 2, 1, 0]],
  center: [[0], [0, 0], [1, 0, 1], [1, 0, 0, 1], [2, 1, 0, 1, 2], [2, 1, 0, 0, 1, 2]],
}

function delays(fn: (index: number, count: number) => number, count: number): number[] {
  return Array.from({ length: count }, (_, index) => fn(index, count))
}

/** The rules the engine writes for a style. */
function compile(style: WebStyleObject): string[] {
  const sheet = createMemorySheet()
  const engine = createLazyEngine({ cache: createCache({ hasLayers: false, prefix: 'm', sheet }) })
  engine.css(style)
  return sheet.rules.map((rule) => rule.replace(/^\.m-[a-z0-9]+/, '&'))
}

describe('stagger', () => {
  describe.each(['first', 'last', 'center'] as const)('from %s', (from) => {
    it("gives the studio's numbers for counts 1 to 6", () => {
      const fn = stagger({ step: 80, from, startDelay: 100 })
      STUDIO[from].forEach((steps, at) => {
        expect(delays(fn, at + 1)).toEqual(steps.map((order) => 100 + order * 80))
      })
    })
  })

  it('starts from the first child by default, with no start delay', () => {
    expect(delays(stagger({ step: 50 }), 3)).toEqual([0, 50, 100])
  })

  it('starts from an index', () => {
    expect(delays(stagger({ step: 10, from: 2 }), 5)).toEqual([20, 10, 0, 10, 20])
  })

  it('spreads the delays along an easing, keeping both ends', () => {
    const fn = stagger({ step: 100, ease: 'cubic-bezier(1, 0, 1, 0)' })
    const [first, , , , last] = delays(fn, 5)
    expect(first).toBe(0)
    expect(last).toBeCloseTo(400)
    const mid = delays(fn, 5)[2]!
    expect(mid).toBeLessThan(200)
    delays(stagger({ step: 100, ease: 'linear' }), 5).forEach((delay, at) =>
      expect(delay).toBeCloseTo(at * 100)
    )
  })

  it('takes an easing description and a start delay', () => {
    const ease = cubicBezier(0.5, 0, 0.5, 1)
    expect(stagger({ step: 10, startDelay: 5, ease: 'linear' })(2, 3)).toBeCloseTo(25)
    expect(typeof ease).toBe('string')
    expect(
      stagger({ step: 10, ease: { kind: 'bezier', x1: 0.5, y1: 0, x2: 0.5, y2: 1 } })(1, 3)
    ).toBeCloseTo(10)
  })

  it('has one delay, the start delay, when every order is 0', () => {
    expect(stagger({ step: 10, startDelay: 7, ease: 'ease-in' })(0, 1)).toBe(7)
    expect(delays(stagger({ step: 10, startDelay: 7, from: 'center', ease: 'linear' }), 2)).toEqual(
      [7, 7]
    )
  })

  describe('grid', () => {
    const grid = [3, 3] as const

    it('measures the straight-line distance in cells from the first cell', () => {
      expect(delays(stagger({ step: 10, grid }), 9)).toEqual([
        0,
        10,
        20,
        10,
        10 * Math.SQRT2,
        10 * Math.hypot(2, 1),
        20,
        10 * Math.hypot(1, 2),
        10 * Math.hypot(2, 2),
      ])
    })

    it('starts from the last cell, the middle, or a cell', () => {
      expect(stagger({ step: 10, grid, from: 'last' })(8, 9)).toBe(0)
      expect(stagger({ step: 10, grid, from: 'last' })(0, 9)).toBeCloseTo(10 * Math.hypot(2, 2))
      expect(delays(stagger({ step: 10, grid, from: 'center' }), 9)[4]).toBe(0)
      expect(stagger({ step: 10, grid, from: 'center' })(0, 9)).toBeCloseTo(10 * Math.SQRT2)
      expect(stagger({ step: 10, grid, from: 5 })(3, 9)).toBe(20)
    })

    it('puts the middle of an even grid between its cells, and eases the ripple', () => {
      expect(stagger({ step: 10, grid: [2, 2], from: 'center' })(0, 4)).toBeCloseTo(
        10 * Math.SQRT1_2
      )
      expect(stagger({ step: 10, grid, ease: 'linear' })(8, 9)).toBeCloseTo(10 * Math.hypot(2, 2))
    })
  })

  describe('errors', () => {
    it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('rejects a step of %s', (step) => {
      expect(() => stagger({ step })).toThrow(RangeError)
    })

    it.each([0, 1.5, Number.NaN])('rejects a count of %s', (count) => {
      expect(() => stagger({ step: 1 })(0, count)).toThrow(RangeError)
    })

    it.each([-1, 3, 0.5])('rejects an index of %s in a count of 3', (index) => {
      expect(() => stagger({ step: 1 })(index, 3)).toThrow(RangeError)
    })

    it('rejects a grid that is not whole columns and rows', () => {
      expect(() => stagger({ step: 1, grid: [0, 2] })).toThrow(RangeError)
      expect(() => stagger({ step: 1, grid: [2, 1.5] })).toThrow(RangeError)
    })
  })

  it('compiles a list of five items, each with its delay', () => {
    const fn = stagger({ step: 80 })
    const rules = Array.from({ length: 5 }, (_, index) => compile({ animationDelay: fn(index, 5) }))
    expect(rules.map((list) => list[0])).toEqual([
      '&{animation-delay:0ms;}',
      '&{animation-delay:80ms;}',
      '&{animation-delay:160ms;}',
      '&{animation-delay:240ms;}',
      '&{animation-delay:320ms;}',
    ])
  })
})
