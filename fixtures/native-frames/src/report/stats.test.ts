import { compare, mean, percentile, refreshRate, summarize } from './stats'

describe('percentile', () => {
  it('takes the nearest rank of the sorted values', () => {
    const values = Array.from({ length: 20 }, (_, index) => 20 - index)
    expect(percentile(values, 0.95)).toBe(19)
    expect(percentile(values, 0.5)).toBe(10)
    expect(percentile(values, 0)).toBe(1)
    expect(values[0]).toBe(20)
  })

  it('is 0 for no values', () => {
    expect(percentile([], 0.95)).toBe(0)
  })
})

describe('refreshRate', () => {
  it.each([
    [16.7, 60],
    [11.1, 90],
    [8.4, 120],
    [6.9, 144],
    [33.3, 30],
  ])('reads a median of %s ms as %s Hz', (interval, rate) => {
    expect(refreshRate([interval, interval, 100])).toBe(rate)
  })

  it('is 60 when nothing was recorded', () => {
    expect(refreshRate([])).toBe(60)
  })
})

describe('summarize', () => {
  it('counts the late frames and the refreshes without a frame', () => {
    const intervals = [16.6, 16.8, 17, 33.4, 100, 16.7]
    expect(summarize({ intervals, mounts: 3 }, 60)).toEqual({
      frames: 6,
      overBudget: 2,
      missed: 6,
      longest: 100,
      p95: 100,
      mounts: 3,
    })
  })

  it('takes the budget from the refresh rate', () => {
    expect(summarize({ intervals: [8.3, 16.7], mounts: 0 }, 120).overBudget).toBe(1)
    expect(summarize({ intervals: [8.3, 16.7], mounts: 0 }, 60).overBudget).toBe(0)
  })

  it('has zeros for an empty recording', () => {
    expect(summarize({ intervals: [], mounts: 0 }, 60)).toEqual({
      frames: 0,
      overBudget: 0,
      missed: 0,
      longest: 0,
      p95: 0,
      mounts: 0,
    })
  })
})

describe('mean', () => {
  it('is the mean, and 0 for no values', () => {
    expect(mean([1, 2, 6])).toBe(3)
    expect(mean([])).toBe(0)
  })
})

describe('compare', () => {
  it('gives the paired difference with its 95% spread', () => {
    const result = compare([10, 20, 30], [12, 23, 34])
    expect(result.alone).toBe(20)
    expect(result.engine).toBe(23)
    expect(result.difference).toBe(3)
    // The differences 2, 3, 4 have a deviation of 1: t(2) * 1 / sqrt(3).
    expect(result.spread).toBeCloseTo(4.3 / Math.sqrt(3))
    expect(result.verdict).toBe('+')
  })

  it('says when the engine is lower', () => {
    expect(compare([5, 5, 5], [3, 3, 3]).verdict).toBe('-')
  })

  it('reads a steady difference no larger than the floor as noise', () => {
    expect(compare([120, 120], [121, 121], 1).verdict).toBe('=')
    expect(compare([120, 120], [122, 122], 1).verdict).toBe('+')
  })

  it('reads one outlier as noise', () => {
    expect(compare([0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 9]).verdict).toBe('=')
  })

  it('reads equal arms as noise', () => {
    expect(compare([1, 1], [1, 1])).toMatchObject({ difference: 0, spread: 0, verdict: '=' })
  })

  it('gives no verdict from one round', () => {
    expect(compare([0], [50])).toMatchObject({ difference: 50, spread: 0, verdict: '=' })
  })

  it('takes a t of 2 past the table', () => {
    const alone = Array.from({ length: 12 }, () => 0)
    const engine = alone.map((_, index) => (index % 2 === 0 ? 1 : 3))
    expect(compare(alone, engine).spread).toBeCloseTo((2 * Math.sqrt(12 / 11)) / Math.sqrt(12))
  })
})
