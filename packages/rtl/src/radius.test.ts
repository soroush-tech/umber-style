import { flipRadius } from './radius'

describe('flipRadius', () => {
  it('gives each corner the radius of its mirror, in every short form', () => {
    expect(flipRadius('3px 9px')).toBe('9px 3px')
    // top-left, top-right and bottom-left, bottom-right: the bottom-left of three values is the top-right.
    expect(flipRadius('3px 9px 5px')).toBe('9px 3px 9px 5px')
    expect(flipRadius('3px 9px 5px 1px')).toBe('9px 3px 1px 5px')
  })

  it('mirrors each axis of the a / b form on its own', () => {
    expect(flipRadius('4px 8px / 2px')).toBe('8px 4px / 2px')
    expect(flipRadius('6px / 0 12px')).toBe('6px / 12px 0')
    expect(flipRadius('1em 2em 3em 4em / 5% 6% 7% 8%')).toBe('2em 1em 4em 3em / 6% 5% 8% 7%')
    expect(flipRadius('1px 2px/3px')).toBe('2px 1px / 3px')
  })

  it('keeps !important at the end', () => {
    expect(flipRadius('2px 7px !important')).toBe('7px 2px !important')
  })

  it('keeps a value whose corners are their own mirrors, as it was written', () => {
    for (const value of ['5px', '50%  50%', '10px / 20px', '4px 4px 4px 4px', 'var(--round)', '']) {
      expect(flipRadius(value)).toBe(value)
    }
  })
})
