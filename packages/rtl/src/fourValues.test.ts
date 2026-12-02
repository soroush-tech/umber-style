import { flipFourValues } from './fourValues'

describe('flipFourValues', () => {
  it('swaps the right and the left of four values', () => {
    expect(flipFourValues('5px 6px 7px 8px')).toBe('5px 8px 7px 6px')
    expect(flipFourValues('0 auto 1em -2px')).toBe('0 -2px 1em auto')
    expect(flipFourValues('solid dashed none dotted')).toBe('solid dotted none dashed')
  })

  it('keeps functions whole and the spacing of the value', () => {
    expect(flipFourValues('var(--a)  rgb(1 2 3) calc(1px + 2px) #abc')).toBe(
      'var(--a)  #abc calc(1px + 2px) rgb(1 2 3)'
    )
  })

  it('keeps !important at the end', () => {
    expect(flipFourValues('1em 2em 3em 4em !important')).toBe('1em 4em 3em 2em !important')
  })

  it('keeps one, two or three values, whose left is their right, and any other count', () => {
    for (const value of [
      '9px',
      '9px 3px',
      '9px 3px 1px',
      '1px 2px 3px 4px 5px',
      '',
      'var(--box)',
    ]) {
      expect(flipFourValues(value)).toBe(value)
    }
  })
})
