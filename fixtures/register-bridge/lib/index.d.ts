// A library that sits between UmberStyle and an app, as a design system does. It has its own registry,
// and in its declarations it merges that registry into UmberStyle's `Register`, through the binding it
// depends on. An app that depends on the library only (and, under pnpm, cannot resolve UmberStyle)
// fills `LibraryRegister` and gets the typed APIs that the library re-exports.
export { styled, ThemeProvider, useTheme, withTheme, StyleSheet } from '@umber-style/react'

/** The registry of the library: its apps fill it with `themes`. */
export interface LibraryRegister {}

declare module '@umber-style/react' {
  interface Register extends LibraryRegister {}
}
