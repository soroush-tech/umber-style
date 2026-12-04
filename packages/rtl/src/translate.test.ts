import { flipTranslate, flipTranslateProperty } from './translate'

describe('flipTranslate', () => {
  it('gives the argument of translateX() the other sign', () => {
    expect(flipTranslate('translateX(14px)')).toBe('translateX(-14px)')
    expect(flipTranslate('translateX(-50%)')).toBe('translateX(50%)')
    expect(flipTranslate('translatex( 2em )')).toBe('translatex( -2em )')
  })

  it('gives the first argument of translate() the other sign, and keeps the vertical one', () => {
    expect(flipTranslate('translate(25%, 12%)')).toBe('translate(-25%, 12%)')
    expect(flipTranslate('translate(8px)')).toBe('translate(-8px)')
    expect(flipTranslate('translate(var(--shift), 0)')).toBe(
      'translate(calc(-1 * var(--shift)), 0)'
    )
  })

  it('negates a bare var(), with a fallback, as the horizontal argument', () => {
    expect(flipTranslate('translateX(var(--shift))')).toBe('translateX(calc(-1 * var(--shift)))')
    expect(flipTranslate('translateX(var(--shift, 2px))')).toBe(
      'translateX(calc(-1 * var(--shift, 2px)))'
    )
    expect(flipTranslate('translate3d(var(--a, var(--b, 1px)), var(--c), 0)')).toBe(
      'translate3d(calc(-1 * var(--a, var(--b, 1px))), var(--c), 0)'
    )
  })

  it('gives the first argument of translate3d() the other sign, and keeps the others', () => {
    expect(flipTranslate('translate3d(1px, 2px, 3px)')).toBe('translate3d(-1px, 2px, 3px)')
  })

  it('flips each translation of a list of functions and keeps the others', () => {
    expect(flipTranslate('rotate(15deg) translateX(3px) scale(2) translate(1px, 1px)')).toBe(
      'rotate(15deg) translateX(-3px) scale(2) translate(-1px, 1px)'
    )
  })

  it('keeps the vertical translations, and anything that is not a translation', () => {
    const values = ['translateY(9px)', 'none', 'translateX()']
    for (const value of [...values, 'translateX( )', 'translateX', 'translate(4px']) {
      expect(flipTranslate(value)).toBe(value)
    }
  })
})

describe('flipTranslateProperty', () => {
  it('gives the first value, the horizontal one, the other sign', () => {
    expect(flipTranslateProperty('12px')).toBe('-12px')
    expect(flipTranslateProperty('-30% 4px')).toBe('30% 4px')
    expect(flipTranslateProperty('var(--x) 0 2px')).toBe('calc(-1 * var(--x)) 0 2px')
  })

  it('negates a bare var(), with a fallback, as the first value', () => {
    expect(flipTranslateProperty('var(--x)')).toBe('calc(-1 * var(--x))')
    expect(flipTranslateProperty('var(--x, 3px) var(--y)')).toBe(
      'calc(-1 * var(--x, 3px)) var(--y)'
    )
  })

  it('keeps none and the CSS-wide keywords', () => {
    for (const value of ['none', 'inherit', 'unset', 'revert-layer']) {
      expect(flipTranslateProperty(value)).toBe(value)
    }
  })
})
