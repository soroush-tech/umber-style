import { cubicBezier, spring } from '@umber-style/motion'
import { type ColorScheme, em, ms, px, rem } from '@umber-style/react'

const base = {
  space: px(0, 4, 8, 12, 16, 24, 32, 48, 64),
  radii: { sm: px(6), md: px(10), lg: px(16), full: px(999) },
  fontSizes: { xs: rem(0.75), sm: rem(0.875), md: rem(1), lg: rem(1.2), xl: rem(2.25) },
  letterSpacings: { tight: em(-0.02), wide: em(0.08) },
  fonts: {
    body: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    mono: "ui-monospace, 'Cascadia Code', Consolas, monospace",
  },
  motion: {
    duration: { fast: ms(150), base: ms(300), slow: ms(700) },
    easing: {
      standard: cubicBezier(0.2, 0, 0, 1),
      springy: spring({ stiffness: 170, damping: 16, mass: 1 }),
    },
  },
  breakpoints: { md: '720px', lg: '1040px' },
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

const make = (palette: Palette) => ({ ...base, palette })

export const light = make({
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

export const dark = make({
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

export const ocean = make({
  bg: '#071a22',
  surface: '#0c2733',
  sunken: '#123544',
  text: '#e4f6fb',
  muted: '#92b9c6',
  border: '#1f4a5b',
  primary: '#4fd0c4',
  onPrimary: '#03201d',
  accent: '#ffc46b',
})

export const berry = make({
  bg: '#fbf0f5',
  surface: '#ffffff',
  sunken: '#f6e2ec',
  text: '#2e1020',
  muted: '#7d5a6b',
  border: '#ecccda',
  primary: '#a8245f',
  onPrimary: '#ffffff',
  accent: '#4b4bb5',
})

export const themes = { light, dark, ocean, berry }
export const colorSchemes = {
  ocean: 'dark',
  berry: 'light',
} satisfies Partial<Record<keyof typeof themes, ColorScheme>>

// The themes of the app, named once: they give `Theme` its shape, so every style function is typed.
declare module '@umber-style/react' {
  interface Register {
    themes: typeof themes
  }
}
