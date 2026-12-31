import isPropValid from '@umber-style/is-prop-valid/react'

isPropValid('tabIndex') // true
isPropValid('data-row') // true
isPropValid('onClick') // true
isPropValid('variant') // false

describe('the example of react.docs.md', () => {
  it('answers as written', () => {
    expect(isPropValid('tabIndex')).toBe(true)
    expect(isPropValid('data-row')).toBe(true)
    expect(isPropValid('onClick')).toBe(true)
    expect(isPropValid('variant')).toBe(false)
  })
})
