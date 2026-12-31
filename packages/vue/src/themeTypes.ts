import type { ColorScheme } from '@umber-style/core'

/** The theme set of a provider that was given `themes`: what `ThemeScript` takes, and the whole merged theme of each name. */
export interface ThemeSet<T> {
  names: readonly string[]
  defaultTheme: string
  attribute: string
  storageKey: string
  system: { light: string; dark: string } | undefined // the device's two names; undefined when not followed
  colorSchemes: Record<string, ColorScheme>
  themes: Record<string, T>
}
