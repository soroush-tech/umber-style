import { readSharedState } from '@umber-style/core/internal'
import { createDefaultStyle } from './style/index.server'
import { createDirection } from './styled/index.server'

// One default style for every copy of the binding in the program, so that a component of one copy reads
// the provider and the cache of another.
const defaults = readSharedState('react.server-default-style@1', createDefaultStyle)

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
  readTheme,
  ThemeProvider,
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
export type { DirectionProps } from './styled/index.server'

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
export { ThemeScript, type ThemeScriptProps } from './script/index.server'
// Client references: each is a `'use client'` module, so a server component that imports one gets a
// reference to it, not its code.
export { CacheProvider } from './cache/index.server'
export {
  useMediaQuery,
  useSelectTheme,
  useSwitchTheme,
  type MediaQueryOptions,
} from './hooks/index.server'
export { ThemeScope, useThemeClass } from './theme/index.server'
export * from './style/index.server'
export * from './types'
