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

  it('negates a bare var() as the horizontal offset, with a fallback or a nested var() too', () => {
    expect(flipShadow('inset var(--w) 0 0 red')).toBe('inset calc(-1 * var(--w)) 0 0 red')
    expect(flipShadow('var(--w) 2px red')).toBe('calc(-1 * var(--w)) 2px red')
    expect(flipShadow('var(--w, 2px) 0 0 red')).toBe('calc(-1 * var(--w, 2px)) 0 0 red')
    expect(flipShadow('VAR(--w, var(--v, 1px)) 0 red')).toBe(
      'calc(-1 * VAR(--w, var(--v, 1px))) 0 red'
    )
    expect(flipShadow('0 0 red, var(--w) 0 0 blue')).toBe('0 0 red, calc(-1 * var(--w)) 0 0 blue')
    expect(flipShadow('var(--w) var(--h)')).toBe('calc(-1 * var(--w)) var(--h)')
  })

  it('flips every shadow of a list with a var() offset', () => {
    expect(
      flipShadow(
        'inset 0 var(--w) 0 red, inset calc(var(--w) * -1) 0 0 red, inset var(--w) 0 0 red'
      )
    ).toBe(
      'inset 0 var(--w) 0 red, inset calc(-1 * calc(var(--w) * -1)) 0 0 red, inset calc(-1 * var(--w)) 0 0 red'
    )
  })

  it('does not take a var() at an end of the shadow for the offset when it may be the colour', () => {
    expect(flipShadow('var(--c) 2px 2px')).toBe('var(--c) -2px 2px')
    expect(flipShadow('inset var(--c) 2px 2px')).toBe('inset var(--c) -2px 2px')
    expect(flipShadow('0 3px 5px var(--shadow)')).toBe('0 3px 5px var(--shadow)')
    expect(flipShadow('var(--c) var(--w) 0 0')).toBe('var(--c) calc(-1 * var(--w)) 0 0')
    expect(flipShadow('2px 2px var(--c), var(--c) 3px 3px')).toBe(
      '-2px 2px var(--c), var(--c) -3px 3px'
    )
  })

  it('reads a var() at the end as the colour, so a var() offset before it is flipped', () => {
    expect(flipShadow('inset var(--w) 0 0 var(--c)')).toBe('inset calc(-1 * var(--w)) 0 0 var(--c)')
    expect(flipShadow('var(--w) var(--h) var(--c)')).toBe('calc(-1 * var(--w)) var(--h) var(--c)')
    expect(flipShadow('inset 2px 0 0 var(--c)')).toBe('inset -2px 0 0 var(--c)')
    expect(flipShadow('1px 2px 3px')).toBe('-1px 2px 3px')
    expect(
      flipShadow(
        'inset 0 var(--w) 0 var(--c), inset calc(var(--w) * -1) 0 0 var(--c), inset var(--w) 0 0 var(--c)'
      )
    ).toBe(
      'inset 0 var(--w) 0 var(--c), inset calc(-1 * calc(var(--w) * -1)) 0 0 var(--c), inset calc(-1 * var(--w)) 0 0 var(--c)'
    )
  })

  it('keeps a value with no length', () => {
    for (const value of [
      'none',
      'var(--elevation)',
      'inherit',
      'var(--elevation) red',
      'var(--a), var(--b)',
    ]) {
      expect(flipShadow(value)).toBe(value)
    }
  })
})
