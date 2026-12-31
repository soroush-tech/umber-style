import isPropValid from '@umber-style/is-prop-valid/vue'

isPropValid('tabindex') // true
isPropValid('stroke-width') // true
isPropValid('onUpdate:modelValue') // true
isPropValid('strokeWidth') // false

describe('the example of vue.docs.md', () => {
  it('answers as written', () => {
    expect(isPropValid('tabindex')).toBe(true)
    expect(isPropValid('stroke-width')).toBe(true)
    expect(isPropValid('onUpdate:modelValue')).toBe(true)
    expect(isPropValid('strokeWidth')).toBe(false)
  })
})
