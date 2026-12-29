import { px } from '@umber-style/react-native'

const base = {
  space: px(0, 4, 8, 12, 16, 24, 32),
  radii: { sm: px(6), md: px(10), lg: px(16), full: px(999) },
  fontSizes: { xs: px(12), sm: px(14), md: px(16), lg: px(19), xl: px(30) },
}

interface Palette {
  bg: string
  surface: string
  sunken: string
  text: string
  muted: string
  border: string
  primary: string
  onPrimary: string
  accent: string
}

const make = (mode: 'light' | 'dark', palette: Palette) => ({ ...base, mode, palette })

export const light = make('light', {
  bg: '#f4f2ee',
  surface: '#ffffff',
  sunken: '#eeebe5',
  text: '#211d19',
  muted: '#6b635a',
  border: '#ddd8d0',
  primary: '#7a4a2b',
  onPrimary: '#ffffff',
  accent: '#2f6f8f',
})

export const dark = make('dark', {
  bg: '#131110',
  surface: '#1d1a18',
  sunken: '#272320',
  text: '#f1ece6',
  muted: '#a89f94',
  border: '#38332e',
  primary: '#e0a779',
  onPrimary: '#231408',
  accent: '#7fc4e3',
})

export const themes = { light, dark }

// The themes of the app, named once: they give `theme` its type in every style function.
declare module '@umber-style/react-native' {
  interface Register {
    themes: typeof themes
  }
}
