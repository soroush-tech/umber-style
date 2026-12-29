import type { Theme as CoreTheme } from '@umber-style/core'

/**
 * The theme of the default style of this binding: what `styled`, `useTheme`, `StyleSheet` and
 * `ThemeProvider` of the default style read. It extends the core's `Theme`, so an app gives it members
 * from either module: `declare module '@umber-style/react-native' { interface Theme extends MyTheme {} }`
 * for React Native alone, or `declare module '@umber-style/core'` for a theme that every binding shares.
 * It adds no member of its own: an optional one, as the web bindings have, would make `serverTheme` and
 * `ThemeProvider` reject the theme of an app that declares no member.
 */
export interface Theme extends CoreTheme {}
