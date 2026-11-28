import { readSharedState } from '@umber-style/core/internal'
import { createDefaultStyle } from './defaultStyle'

// One default style for every copy of the binding in the program, so that a component of one copy reads
// the provider of another.
const defaults = readSharedState('react-native.default-style@1', createDefaultStyle)

// Each name is annotated, so that the declaration file names the type of the default style (whose theme is
// `AppTheme`, read where the app compiles) and not the type that the theme is when the package is built.
type Defaults = ReturnType<typeof createDefaultStyle>

export const configure: Defaults['configure'] = defaults.configure
export const styled: Defaults['styled'] = defaults.styled
export const StyleSheet: Defaults['StyleSheet'] = defaults.StyleSheet
export const useStyle: Defaults['useStyle'] = defaults.useStyle
export const withStyle: Defaults['withStyle'] = defaults.withStyle
export const useTheme: Defaults['useTheme'] = defaults.useTheme
export const withTheme: Defaults['withTheme'] = defaults.withTheme
export const ThemeProvider: Defaults['ThemeProvider'] = defaults.ThemeProvider
export const ThemeScope: Defaults['ThemeScope'] = defaults.ThemeScope
export const useThemeClass: Defaults['useThemeClass'] = defaults.useThemeClass
export const useMediaQuery: Defaults['useMediaQuery'] = defaults.useMediaQuery
export const ThemeContext: Defaults['ThemeContext'] = defaults.ThemeContext
export const apply: Defaults['apply'] = defaults.apply
export const css: Defaults['css'] = defaults.css
export const themeClass: Defaults['themeClass'] = defaults.themeClass
export const when: Defaults['when'] = defaults.when
export const whenScheme: Defaults['whenScheme'] = defaults.whenScheme
export const keyframes: Defaults['keyframes'] = defaults.keyframes
export const globalStyles: Defaults['globalStyles'] = defaults.globalStyles
export const Global: Defaults['Global'] = defaults.Global

export { at, state, type Register, type StateKey, type StateName } from '@umber-style/core'
export { setNonceSource, type NonceSource } from '@umber-style/core'
export { CacheProvider } from './CacheProvider'
export * from './alpha'
export * from './calc'
export { createStyle } from './createStyle'
export * from './defaultStyle'
export * from './nativeStyle'
export type { NativeLength, NativeTheme } from './nativeTheme'
export * from './types'
export type { MediaQueryOptions } from './windowState'
