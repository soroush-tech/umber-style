import { createStyle, px, rem } from '@umber-style/react'

const base = {
  space: px(0, 4, 8, 12, 16, 24, 32),
  radii: { md: px(10), lg: px(16), full: px(999) },
  fontSizes: { xs: rem(0.75), sm: rem(0.875), lg: rem(1.2), xl: rem(2) },
  font: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  breakpoints: { md: '720px' },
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
}

const make = (palette: Palette) => ({ ...base, palette })

const light = make({
  bg: '#f4f2ee',
  surface: '#ffffff',
  sunken: '#eeebe5',
  text: '#211d19',
  muted: '#6b635a',
  border: '#ddd8d0',
  primary: '#7a4a2b',
  onPrimary: '#ffffff',
})

const dark = make({
  bg: '#131110',
  surface: '#1d1a18',
  sunken: '#272320',
  text: '#f1ece6',
  muted: '#a89f94',
  border: '#38332e',
  primary: '#e0a779',
  onPrimary: '#231408',
})

export const themes = { light, dark }
export type AppTheme = typeof light

// The style of the app, made once. Server components and client components both import this module.
export const { styled, ThemeProvider, Global, keyframes } = createStyle(light, { prefix: 'nx' })
