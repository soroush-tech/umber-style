import { asIs, configure } from '@umber-style/react'

// The app's theme module, the one place that configures the default style. The components that define
// styled components (`server-parts.tsx`, `client-parts.tsx`) are imported BEFORE it, by the layout and by
// the providers file: a build that loads them first used to fail with "configure must be called before the
// default style is used". The breakpoints are marked: the engine writes no variable for them, on the server
// and in the browser.
export const configTheme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
  breakpoints: asIs({ md: '840px' }),
}

// Server components read `serverTheme`; a page's theme is the one its outermost provider gives.
configure({ prefix: 'cfg', serverTheme: configTheme })

// The type of the theme of the default style, declared once for every file of the app.
declare module '@umber-style/core' {
  interface Theme extends ConfigTheme {}
}
type ConfigTheme = typeof configTheme
