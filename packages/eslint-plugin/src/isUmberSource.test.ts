import { isUmberSource } from './isUmberSource'

describe('isUmberSource', () => {
  it.each([
    'umber-style/react',
    'umber-style/vue/motion',
    'umber-style/react-native/animated',
    'umber-style/react-hybrid',
    '@umber-style/core',
    '@umber-style/react-hybrid',
    '@umber-style/react/internal',
  ])('is true for %s', (source) => {
    expect(isUmberSource(source)).toBe(true)
  })

  it.each([
    'react',
    'umber-styles',
    // The paths of `umber-style` that it no longer has.
    'umber-style',
    'umber-style/testing',
    'umber-style/rtl',
    'umber-style/is-prop-valid/react',
    'umber-style-extra/react',
    '@umber-styles/core',
    './umber-style',
  ])('is false for %s', (source) => {
    expect(isUmberSource(source)).toBe(false)
  })
})

describe('isUmberSource, with listed sources', () => {
  it('is true for a listed package, a listed path and a match of a glob', () => {
    expect(isUmberSource('@gild-ui/react', ['@gild-ui/react'])).toBe(true)
    expect(isUmberSource('./engine/styleEngine', ['./engine/styleEngine'])).toBe(true)
    expect(isUmberSource('../engine/styleEngine', ['**/engine/styleEngine'])).toBe(true)
    expect(isUmberSource('@gild-ui/react', ['@gild-ui/*'])).toBe(true)
  })

  it('is false for what is not listed, and still true for its own packages', () => {
    expect(isUmberSource('@gild-ui/react', ['@gild-ui/motion'])).toBe(false)
    expect(isUmberSource('umber-style/react', ['@gild-ui/react'])).toBe(true)
  })
})

describe('isUmberSource, the package of each platform', () => {
  it.each(['react-umber', 'vue-umber', 'react-native-umber', 'react-hybrid-umber'])(
    'is true for %s and its subpaths, and false for a longer name',
    (name) => {
      expect(isUmberSource(name)).toBe(true)
      expect(isUmberSource(`${name}/motion`)).toBe(true)
      expect(isUmberSource(`${name}-extra`)).toBe(false)
    }
  )
})
