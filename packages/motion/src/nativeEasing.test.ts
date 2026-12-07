import { evaluate } from './evaluate'
import { spring } from './easingValues'
import { createEasingWorklet, readEasingTable, sampleEasing, TABLE_STEPS } from './nativeEasing'

describe('sampleEasing', () => {
  it('samples the easing at equal steps of time, from 0 to 1, with the answer of evaluate', () => {
    const table = sampleEasing('ease-in-out')
    expect(table).toHaveLength(TABLE_STEPS + 1)
    expect(table[0]).toBe(0)
    expect(table[TABLE_STEPS]).toBe(1)
    expect(table[64]).toBe(evaluate('ease-in-out', 64 / TABLE_STEPS))
  })
})

describe('readEasingTable', () => {
  it('reads on a sample as the sample, and between two samples on the line between them', () => {
    const table = [0, 0.5, 1]
    expect(readEasingTable(table, 0.5)).toBe(0.5)
    expect(readEasingTable([0, 1, 4], 0.75)).toBe(2.5)
  })

  it('clamps the time, and keeps what overshoots 1', () => {
    expect(readEasingTable([0, 2, 1], -1)).toBe(0)
    expect(readEasingTable([0, 2, 1], 3)).toBe(1)
    expect(readEasingTable([0, 2, 1], 0.5)).toBe(2)
  })
})

describe('createEasingWorklet', () => {
  it('follows the curve of the web within a table step, for a spring too', () => {
    const text = spring({ stiffness: 220, damping: 12, mass: 1 })
    const run = createEasingWorklet(text)
    for (const t of [0, 0.1, 0.33, 0.5, 0.9, 1]) {
      expect(Math.abs(run(t) - evaluate(text, t))).toBeLessThan(0.01)
    }
    expect(Math.max(...[0.1, 0.2, 0.3].map(run))).toBeGreaterThan(1)
  })
})
