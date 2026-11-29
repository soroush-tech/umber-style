import { expectTypeOf } from 'vitest'
import type { Interpolation, Register, Theme } from './index'

const light = { palette: { primary: '#0000ff' }, onlyLight: 'light' }
const dark = { palette: { primary: '#ffffff' }, onlyDark: 'dark' }
const themes = { light, dark }

// An app fills the registry through the entry it imports from: the interface is the core's.
declare module './index' {
  interface Register {
    themes: typeof themes
  }
}

/** The theme that a function of the interpolation of `css` reads. */
type ThemeOf<T> = T extends (props: { theme: infer U }) => unknown ? U : never

describe('the theme type of the plain layer', () => {
  it('is the Theme interface, which takes one shape from the registered themes: the keys they all have', () => {
    expectTypeOf<ThemeOf<Interpolation>>().toEqualTypeOf<Theme>()
    expectTypeOf<Register['themes']>().toEqualTypeOf<typeof themes>()
    expectTypeOf<keyof Theme>().toEqualTypeOf<'_theme' | 'palette'>()
    expectTypeOf<Theme['palette']>().toEqualTypeOf<{ primary: string }>()
    expectTypeOf<Theme>().not.toEqualTypeOf<typeof light | typeof dark>()
  })
})
