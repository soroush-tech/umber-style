import { alpha as nativeHybridAlpha } from './react-hybrid-native'
import { alpha as nativeAlpha } from './react-native'
import { alpha as webAlpha } from './react'

describe('alpha of umber-style/react-hybrid', () => {
  it('is the native one under the native condition', () => {
    expect(nativeHybridAlpha).toBe(nativeAlpha)
    expect(nativeHybridAlpha('#fff', 0.5)).toBe('rgba(255, 255, 255, 0.5)')
  })

  it('is the web one on the web: a color-mix() value that is an object, where the shared type says string', () => {
    const mixed = webAlpha('red', 0.5)
    expect(typeof mixed).toBe('object')
    expect(String(mixed)).toBe('color-mix(in srgb, red 50%, transparent)')
  })

  it('gives a named colour back unchanged on React Native, so its opacity is lost', () => {
    expect(nativeHybridAlpha('red', 0.5)).toBe('red')
    expect(nativeHybridAlpha('hsl(0 100% 50%)', 0.5)).toBe('hsl(0 100% 50%)')
  })
})
