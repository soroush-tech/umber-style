/**
 * The style types of the core that an app annotates with or uses `satisfies` with, and every type of the core
 * that the declarations of this package name: a library that depends on this binding alone can hand on an API
 * as a value, and its declarations name these types through this package (#108).
 */
export type {
  AlphaColor,
  BindingOptions,
  Cache,
  CachePlugin,
  ColorScheme,
  ComponentSelector,
  CSSObject,
  CssArgument,
  DeepPartial,
  DeepPartialObject,
  Engine,
  GlobalStylesInput,
  KeyframesInput,
  KeyframesOptions,
  ObjectSheet,
  PropsTaking,
  SheetStyles,
  StyleInput,
  StylerOptions,
  WrapperOwnStatics,
  InterpolationResult,
  Keyframes,
  SerializedStyles,
  StaticTemplateValue,
  TemplateValue,
  UmberCache,
  Register,
  GlobalInput,
  GlobalStyleObject,
  GlobalStyles,
  KeyframesSteps,
  LivePercent,
  LiveValue,
  NestedKey,
  SchemeKey,
  SchemeName,
  SheetEntry,
  StateKey,
  StateName,
  StyleObject,
  StyleTypeOptions,
  ThemedEntries,
  ThemedEntry,
  ThemeInput,
  ThemeKey,
  ThemeRefs,
  WebNested,
  WebProperties,
  WebStyleObject,
} from '@umber-style/core'

export type * from './themeTypes'
export type * from './optionTypes'
export type * from './styledTypes'
export type * from './wholeStyleTypes'
