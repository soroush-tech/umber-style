import { flipShadow } from './shadows'

describe('flipShadow', () => {
  it('gives the horizontal offset the other sign, wherever the colour is', () => {
    expect(flipShadow('4px 1px 6px #000')).toBe('-4px 1px 6px #000')
    expect(flipShadow('rgb(0 0 0 / 40%) -3px 2px')).toBe('rgb(0 0 0 / 40%) 3px 2px')
    expect(flipShadow('inset 5px 0 0 2px navy')).toBe('inset -5px 0 0 2px navy')
    expect(flipShadow('2px 2px')).toBe('-2px 2px')
  })

  it('flips each shadow of a list', () => {
    expect(flipShadow('1px 1px blue, inset -7px 3px red,0 4px 2px green')).toBe(
      '-1px 1px blue, inset 7px 3px red,0 4px 2px green'
    )
  })

  it('negates a math function as a whole, and keeps a zero offset', () => {
    expect(flipShadow('calc(1px + 1em) 0 gray')).toBe('calc(-1 * calc(1px + 1em)) 0 gray')
    expect(flipShadow('0 3px 5px var(--shadow)')).toBe('0 3px 5px var(--shadow)')
  })

  it('takes the first number for the horizontal offset: a var() in its place is not read as one', () => {
    expect(flipShadow('var(--x) 2px red')).toBe('var(--x) -2px red')
  })

  it('keeps a value with no length', () => {
    for (const value of ['none', 'var(--elevation)', 'inherit']) {
      expect(flipShadow(value)).toBe(value)
    }
  })
})
