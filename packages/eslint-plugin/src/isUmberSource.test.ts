import { isUmberSource } from './isUmberSource'

describe('isUmberSource', () => {
  it.each(['umber-style', 'umber-style/react', '@umber-style/core', '@umber-style/react/internal'])(
    'is true for %s',
    (source) => {
      expect(isUmberSource(source)).toBe(true)
    }
  )

  it.each([
    'react',
    'umber-styles',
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
