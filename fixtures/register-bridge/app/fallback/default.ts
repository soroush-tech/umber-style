// The app of the fallback library, which registers no themes: the theme is the built-in one.
import { styled, themeClass, useTheme } from '@umber-fixtures/register-bridge-lib/fallback'

export const brand: string = useTheme().palette.brand
// @ts-expect-error a key that the built-in theme of the library does not have
export const accent = useTheme().palette.accent
export const Box = styled('div')(({ theme }) => ({ color: theme.palette.text }))
export const brandClass: string = themeClass({ palette: { brand: '#ff0000' } })
