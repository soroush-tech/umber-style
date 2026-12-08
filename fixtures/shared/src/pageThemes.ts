import { darkTheme, lightTheme } from './themes'

// The themes of the page of the four cases: the outermost provider and <ThemeScript> in the head use them.

export const contrastTheme = {
  ...darkTheme,
  palette: {
    ...darkTheme.palette,
    background: '#000000',
    surface: '#000000',
    text: '#ffff00',
    primary: '#00ffff',
    border: '#ffff00',
  },
}

export const pageThemes = { light: lightTheme, dark: darkTheme, contrast: contrastTheme }

/** `contrast` is not named light or dark, so its colour scheme is said here. */
export const pageColorSchemes = { contrast: 'dark' } as const

export const PAGE_DEFAULT = 'system'
