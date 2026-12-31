import { readSharedState } from '@umber-style/core/internal'
import { createDefaultStyle } from './defaultStyle'
import { createDirection } from './Direction'

export type { DirectionProps } from './Direction'

// One default style for every copy of the binding in the program, so that a component of one copy reads
// the provider of another.
const defaults = readSharedState('vue.default-style@1', createDefaultStyle)

export const {
  configure,
  getEngine,
  styled,
  StyleSheet,
  useStyle,
  useStyleValue,
  useCache,
  useTheme,
  ThemeProvider,
  ThemeScope,
  useThemeClass,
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
export {
  setNonceSource,
  themeAttributes,
  themeScript,
  type NonceSource,
  type SystemNames,
  type SystemOption,
  type ThemeChoices,
  type ThemeScriptOptions,
} from '@umber-style/core'
export { CacheProvider } from './CacheProvider'
export * from './createStyle'
export * from './defaultStyle'
export { ThemeScript } from './ThemeScript'
export {
  useSelectTheme,
  useSwitchTheme,
  type SelectThemeResult,
  type SwitchThemeName,
  type SwitchThemeResult,
} from './useSwitchTheme'
export * from './types'
