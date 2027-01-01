import { readSharedState } from '@umber-style/core/internal'
import { createDefaultStyle } from './style'

// One default style for every copy of the binding in the program, so that a component of one copy reads
// the provider of another.
const defaults = readSharedState('react-native.default-style@1', createDefaultStyle)

export const {
  configure,
  styled,
  StyleSheet,
  useStyle,
  useStyleValue,
  withStyle,
  useTheme,
  withTheme,
  ThemeProvider,
  ThemeScope,
  useThemeClass,
  useMediaQuery,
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
  asIs,
  defineTheme,
  fallback,
  state,
  val,
  variable,
  type DefinedTheme,
  type NestedKey,
  type Register,
  type ThemeModes,
  type ThemePath,
  type SharedLength,
  type SharedLengthStep,
  type SharedLengthThemeKey,
  type SharedTheme,
  type SharedUnitValue,
  type StateKey,
  type StateName,
} from '@umber-style/core'
export { createCache, type UmberCache, type UmberCacheOptions } from '@umber-style/cache'
export { setNonceSource, type NonceSource } from '@umber-style/core'
export type { SharedEm } from '@umber-style/core'
export {
  add,
  alpha,
  divide,
  multiply,
  negate,
  ms,
  px,
  rem,
  s,
  deg,
  turn,
  em,
  subtract,
  type NativeElementStyle,
  type NativeLength,
  type NativeMotionStyle,
  type NativeObjectSheet,
  type NativeSheetEntry,
  type NativeSheetInput,
  type NativeSheetMark,
  type NativeSheetStyles,
  type LayoutDriver,
  type LayoutTransitionTiming,
  type NativeStyleFunction,
  type NativeStyleInput,
  type NativeStyleObject,
  type NativeStyleResult,
  type NativeTheme,
  type Operand,
  type Percent,
} from './native'
export {
  at,
  CacheProvider,
  createDefaultStyle,
  createStyle,
  type DefaultStyleOptions,
} from './style'
export { Direction, type DirectionProps } from './styled'
export {
  useSelectTheme,
  useSwitchTheme,
  type SelectThemeResult,
  type SwitchThemeName,
  type SwitchThemeResult,
} from './theme'
export type * from './themeTypes'
export * from './pluginTypes'
export * from './types'
export type { MediaQueryOptions } from './window'
