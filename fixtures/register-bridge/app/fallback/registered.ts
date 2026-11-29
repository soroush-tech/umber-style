// The app of the fallback library, which registers its themes: the theme has their shape, and the
// built-in theme of the library is gone.
import { styled, themeClass, useTheme } from '@umber-fixtures/register-bridge-lib/fallback'

const light = { palette: { primary: '#0000ff', accent: '#ff00ff' }, onlyLight: 'light' }
const dark = { palette: { primary: '#ffffff', accent: '#00ffff' }, onlyDark: 'dark' }
const themes = { light, dark }

declare module '@umber-fixtures/register-bridge-lib/fallback' {
  interface LibraryRegister {
    themes: typeof themes
  }
}

export const accent: string = useTheme().palette.accent
// @ts-expect-error a key that only one of the themes has
export const onlyDark = useTheme().onlyDark
// @ts-expect-error the built-in theme of the library is gone once the app registers its themes
export const brand = useTheme().palette.brand
export const Box = styled('div')(({ theme }) => ({ color: theme.palette.accent }))
export const darkClass: string = themeClass(dark)
