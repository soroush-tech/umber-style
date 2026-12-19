import { asIs, configure, defineTheme, px } from '@umber-style/react'

// The theme of the app, marked and defined once. The breakpoints have the mode asIs: the engine writes no
// variable for them, on the server and in the browser, and the `$modes` of the theme say so wherever the
// theme goes. The style of a button is a function of the theme, as a design system gives one for each
// variant of a component.
export const configTheme = defineTheme({
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: px(0, 4, 8, 16),
  breakpoints: asIs({ md: '840px' }),
  components: {
    button: {
      style: (props: { theme: { palette: { primary: string } } }) => ({
        color: props.theme.palette.primary,
      }),
    },
  },
})

/**
 * The one place that configures the default style, called at the top of every entry that runs first:
 * `instrumentation.ts` (the server, when it starts), `instrumentation-client.ts` (the browser, before
 * hydration) and the root layouts (the build, which prerenders pages and never calls `register()`).
 * In production the first call wins and the later ones are ignored, so each entry may call it. That is
 * what the function in `configTheme` is for: `instrumentation.ts` and the root layout are two bundles,
 * each minified on its own, so the function has other source text in each and the two calls cannot be
 * compared. `serverTheme` is the theme of anything with no provider, server components and client
 * components alike.
 */
export function setup(): void {
  configure({ prefix: 'cfg', serverTheme: configTheme })
}

// The type of the theme of the default style, declared once for every file of the app.
declare module '@umber-style/core' {
  interface Theme extends ConfigTheme {}
}
type ConfigTheme = typeof configTheme
