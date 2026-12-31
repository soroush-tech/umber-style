import isPropValid from '@umber-style/is-prop-valid/react-native'

isPropValid('testID') // true
isPropValid('accessibilityLabel') // true
isPropValid('onPress') // true
isPropValid('className') // false

describe('the example of react-native.docs.md', () => {
  it('answers as written', () => {
    expect(isPropValid('testID')).toBe(true)
    expect(isPropValid('accessibilityLabel')).toBe(true)
    expect(isPropValid('onPress')).toBe(true)
    expect(isPropValid('className')).toBe(false)
  })
})
