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
