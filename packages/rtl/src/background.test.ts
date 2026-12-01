import { flipBackgroundPosition } from './background'

describe('flipBackgroundPosition', () => {
  it('measures the horizontal percentage from the other side, with as many decimals', () => {
    expect(flipBackgroundPosition('30% 60%')).toBe('70% 60%')
    expect(flipBackgroundPosition('12.5% 0')).toBe('87.5% 0')
    expect(flipBackgroundPosition('0.250% 10px')).toBe('99.750% 10px')
    expect(flipBackgroundPosition('100%')).toBe('0%')
    expect(flipBackgroundPosition('-20%')).toBe('120%')
  })

  it('swaps left and right wherever they are', () => {
    expect(flipBackgroundPosition('left bottom')).toBe('right bottom')
    expect(flipBackgroundPosition('top right')).toBe('top left')
    expect(flipBackgroundPosition('right 15% bottom 4px')).toBe('left 15% bottom 4px')
    expect(flipBackgroundPosition('left 3em')).toBe('right 3em')
    expect(flipBackgroundPosition('bottom 10px right 70%')).toBe('bottom 10px left 70%')
  })

  it('flips each layer of a list on its own', () => {
    expect(flipBackgroundPosition('10% 10%, left 2px top, 45%')).toBe('90% 10%, right 2px top, 55%')
  })

  it('keeps !important at the end', () => {
    expect(flipBackgroundPosition('40% 5% !important')).toBe('60% 5% !important')
  })

  it('keeps a length, a vertical percentage, a percentage in a function and other words', () => {
    const values = ['12px 40%', 'center 30%', 'calc(25% + 4px) 0', 'top', '', 'x% 1%', '%']
    for (const value of [...values, 'center', '50%']) {
      expect(flipBackgroundPosition(value)).toBe(value)
    }
  })
})
