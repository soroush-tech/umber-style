// A library that registers the themes of its apps, as index.d.ts does, and also gives `Theme` a built-in
// theme of its own. It merges that theme only while its apps register none: an app's themes give `Theme`
// their shape, and a built-in theme merged with them would be a second base of `Theme` with the same keys
// of other types, an error in these declarations.
export { styled, themeClass, useTheme } from '@umber-style/react'

/** The built-in theme of the library, for an app that registers no themes. */
export interface LibraryTheme {
  palette: { brand: string; text: string }
}

/** The registry of the library: its apps fill it with `themes`. */
export interface LibraryRegister {}

/** The built-in theme while no themes are registered, else nothing. */
export type LibraryFallback = LibraryRegister extends { themes: unknown }
  ? Record<never, never>
  : LibraryTheme

declare module '@umber-style/react' {
  interface Register extends LibraryRegister {}
  interface Theme extends LibraryFallback {}
}
