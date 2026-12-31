import { readSharedState } from '@umber-style/core/internal'
import { createDefaultStyle } from './style'
import { createDirection } from './styled'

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
  useCache,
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

export const Direction = createDirection(styled)
export type { DirectionProps } from './styled'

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
  ms,
  px,
  rem,
  s,
  deg,
  turn,
  em,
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
export {
  themeAttributes,
  themeScript,
  type ThemeChoices,
  type ThemeScriptOptions,
} from '@umber-style/core'
export { CacheProvider } from './cache'
export { ThemeScript, type ThemeScriptProps } from './script'
export { useMediaQuery, useSelectTheme, useSwitchTheme, type MediaQueryOptions } from './hooks'
export * from './style'
export * from './types'
