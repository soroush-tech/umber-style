import { asIs, configure, defineTheme, px } from '@umber-style/react'
import { themeCookie } from '@umber-style/server/cookie'

// The theme of the page that uses the default style, marked and defined once. The breakpoints have the
// mode asIs: the engine writes no variable for them, on the server and in the browser.
export const configTheme = defineTheme({
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: px(0, 4, 8, 16),
  breakpoints: asIs({ md: '840px' }),
})

/**
 * The one place that configures the default style. Vike calls it from `+onCreateGlobalContext.ts`, which
 * runs once when the server starts (the development server, the prerender) and once in the browser, before
 * any page renders. `serverTheme` is the theme of anything with no provider.
 */
export function setup(): void {
  // The cookie plugin keeps the choice of each theme switch of the app where the server reads it, for the page
  // at /themes-cookie.
  configure({ prefix: 'cfg', serverTheme: configTheme, plugins: [themeCookie()] })
}

// The type of the theme of the default style, declared once for the files of the page that uses it.
declare module '@umber-style/core' {
  interface Theme extends ConfigTheme {}
}
type ConfigTheme = typeof configTheme
