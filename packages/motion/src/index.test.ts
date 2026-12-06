import * as motion from './index'

describe('the entry of the package', () => {
  it('exports the public functions and no helper', () => {
    expect(Object.keys(motion).sort()).toEqual([
      'bounce',
      'clamp',
      'cubicBezier',
      'evaluate',
      'fromCss',
      'hold',
      'interpolate',
      'linear',
      'mix',
      'overshoot',
      'progress',
      'progressAt',
      'spring',
      'steps',
      'toCss',
      'wiggle',
      'wrap',
    ])
  })

  it('keeps hold as the string it was', () => {
    expect(motion.hold).toBe('steps(1, end)')
  })
})
