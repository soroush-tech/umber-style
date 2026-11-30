import { readSharedState } from '@umber-style/core/internal'
import { createDefaultStyle } from './defaultStyle'

// One default style for every copy of the binding in the program, so that a component of one copy reads
// the provider and the cache of another.
const defaults = readSharedState('react.default-style@1', createDefaultStyle)

export const {
  configure,
  getEngine,
  styled,
  StyleSheet,
  useStyle,
  withStyle,
  useStyleValue,
  useTheme,
  withTheme,
  ThemeProvider,
  ThemeScope,
  useThemeClass,
  ThemeContext,
  apply,
  css,
  themeClass,
  when,
  whenScheme,
  keyframes,
  globalStyles,
  Global,
} = defaults

export {
  add,
  alpha,
  asIs,
  at,
  defineTheme,
  divide,
  fallback,
  multiply,
  negate,
  state,
  subtract,
  val,
  variable,
  type DefinedTheme,
  type ThemeModes,
  type ThemePath,
} from '@umber-style/core'
export { createCache, type UmberCache, type UmberCacheOptions } from '@umber-style/cache'
export { setNonceSource, type NonceSource } from '@umber-style/core'
export { CacheProvider } from './CacheProvider'
export { useMediaQuery, type MediaQueryOptions } from './useMediaQuery'
export * from './createStyle'
export * from './defaultStyle'
export * from './types'
