// What the types of `umber-style/react-hybrid` share under every export condition: the styling that runs on the
// web and on React Native, `useTheme` with it, and in server components (`shared.server.ts` adds
// `readTheme`, `shared.ts` the context and the portal helpers). This file holds types and declarations
// only: it is never loaded.
import type {
  ComponentProps,
  ComponentType,
  ElementType,
  FunctionComponent,
  ReactElement,
} from 'react'
import type {
  asIs as coreAsIs,
  ColorScheme,
  DeepPartial,
  defineTheme as coreDefineTheme,
  fallback as coreFallback,
  GlobalStyles,
  GlobalStylesInput,
  KeyframesInput,
  KeyframesOptions,
  NestedKey,
  SchemeKey,
  SchemeName,
  SheetEntry,
  StateKey,
  StateName,
  StaticTemplateValue,
  ThemedEntries,
  ThemedEntry,
  ThemeKey,
  val as coreVal,
  variable as coreVariable,
  WebNested,
  WebProperties,
  WebStyleObject,
} from '@umber-style/core'
import type {
  DefaultStyleOptions,
  DirectionProps,
  GlobalProps,
  PropsTaking,
  StyledOptions,
  StyleWrapper,
  Theme,
  ThemeProviderProps,
  ThemeScriptProps,
  ThemeSetProviderProps,
  UmberCache,
  UmberCacheOptions,
  WrappedComponent,
} from '@umber-style/react'
import type {
  AnimatedDriver,
  NativeSheetEntry,
  NativeStyleObject,
  StateProps,
} from '@umber-style/react-native'

/** The keys that the web style and the native style both have. */
type SharedKeys = keyof WebProperties & keyof NativeStyleObject

/** A percentage: `'50%'`. */
export type SharedPercent = `${number}%`

/**
 * A value of `useStyleValue` in shared code: the value a style reads, given straight as a property value
 * (`{ left }`), and `get()` to read what it holds outside a render, the number or the percentage as text
 * that it was made from. It is the one shape that the web binding and the React Native binding both
 * have; what each adds (`.value`, `${left}`, the helpers, animations) is for the entry of that platform.
 */
export interface SharedStyleValue<V extends number | SharedPercent = number | SharedPercent> {
  /** What the value holds now: a number, or a percentage as text when the first value was one. */
  get(): V
}

/** The setter of `useStyleValue` in shared code: a new value of the kind the first one was, or a function of the value before. It renders nothing. */
export type SharedStyleValueSetter<V extends number | SharedPercent = number | SharedPercent> = (
  next: V | ((previous: V) => V)
) => void

/**
 * `useStyleValue` in shared code: `useStyleValue(10)` or `useStyleValue('10%')` gives `[value, setValue]`.
 * The value goes straight into a style, `{ left }`; `setValue('40%')` or `setValue((previous) => ...)`
 * changes it with no render, and a number stays a number, a percentage a percentage. On React Native it
 * needs the animated entry (`animated`) and throws without it.
 */
export interface SharedUseStyleValue {
  (initial: number): [SharedStyleValue<number>, SharedStyleValueSetter<number>]
  (initial: SharedPercent): [SharedStyleValue<SharedPercent>, SharedStyleValueSetter<SharedPercent>]
}

/**
 * The part of a style that both platforms understand: the keys that are in both types, each with the
 * values that are valid in both (a number, a percentage and `auto` are; `grid` and `10px` are not), and
 * a value of `useStyleValue`.
 */
export type SharedProperties = {
  [K in SharedKeys]?: (WebProperties[K] & NativeStyleObject[K]) | SharedStyleValue
}

/**
 * A style for web and mobile: the keys valid on both, plus two parts for one platform each. On the web
 * `web` is merged over the rest and `native` is dropped; on React Native it is the other way round.
 */
export type SharedStyleObject = SharedProperties & {
  /** Only on the web: nested selectors, at-rules, any CSS property. */
  web?: WebStyleObject | null | false
  /** Only on React Native: any key of the platform's styles. */
  native?: NativeStyleObject | null | false
}

/** What a shared style function may return. */
export type SharedStyleResult = SharedStyleObject | null | undefined | false

/** A shared style that is computed from the props and the theme. */
export type SharedStyleFunction<T, P> = (props: P & { theme: T }) => SharedStyleResult

/** A shared style object, or a function of the props and the theme; the defaults accept any function. */
export type SharedStyleInput<T = never, P = never> = SharedStyleObject | SharedStyleFunction<T, P>

/** A set of named shared styles. */
export type SharedSheetStyles = Record<string, SharedStyleObject>

/** What a shared sheet is made from: one style for each name, or a function of the theme that returns them. */
export type SharedSheetInput<K extends string, T> =
  | Record<K, SharedStyleObject>
  | ((theme: T) => Record<K, SharedStyleObject>)

/** A shared sheet given as an object: one style for each name, with a function left out (the compiler tries the object form first). */
export type SharedObjectSheet<K extends string> = Record<K, SharedStyleObject> & { call?: never }

/** An entry of a sheet: a class name on the web, a registered style object on React Native. Pass it on; do not read it. */
export type SharedEntry = SheetEntry | NativeSheetEntry

/** What the `style` prop of a shared styled component takes. */
export type SharedStyleProp =
  | SharedEntry
  | ThemedEntry
  | SharedStyleObject
  | false
  | null
  | undefined
  | readonly SharedStyleProp[]

/**
 * What a `style` prop that takes sheet entries only takes, in shared code: an entry (of
 * `StyleSheet.create`, `useStyle` or `css()`), a handle of a sheet made from a function of the theme
 * (`sheet.card`), `false`, `null`, `undefined`, and lists of them, nested. A plain style object and a
 * string are type errors. It is a part of the `style` of a shared styled component.
 */
export type SheetStyleProp =
  | SharedEntry
  | ThemedEntry
  | false
  | null
  | undefined
  | readonly SheetStyleProp[]

/** The props of a shared component: those of its tag and its own, with `as` and a shared `style`. */
type SharedComponentProps<C extends ElementType, P extends object> = Omit<
  ComponentProps<C>,
  keyof P | 'as' | 'style'
> &
  P & { as?: ElementType; style?: SharedStyleProp }

/** A component that `styled` made in shared code: the props of its tag and its own, the state props, with `as` and a shared `style`. */
export type SharedStyledComponent<C extends ElementType, P extends object> = FunctionComponent<
  SharedComponentProps<C, P> & StateProps
>

/** What a library exports of a shared styled component: the same props without the state props. */
export type SharedPublicComponent<C extends ElementType, P extends object> = FunctionComponent<
  SharedComponentProps<C, P>
>

/**
 * The props `P` of a shared style function as it reads them: `theme` is `unknown`, so it is the theme of
 * the style and an annotation of it is checked against that. A mapped type over `keyof P`, so the compiler
 * infers `P` from the annotation of the function's parameter.
 */
type SharedOwnProps<P> = { [K in keyof P]: K extends 'theme' ? unknown : P[K] }

/**
 * The check of a styled factory that its component's props `Props` fit the parameter `In` of the `mapProps`
 * option. It is the `this` of the factory's call signatures: `unknown` where they fit (a `this` of any kind
 * is accepted, the tag shorthands call the factory as a method), and an object whose key is the message
 * where they do not, which a call reports as an error. `In` is `unknown` with no `mapProps` and `never`
 * for a `mapProps` typed `(props: never) => object` (a wrapper's pass-through): neither is checked.
 */
type MapPropsFits<Props, In> = [In] extends [never]
  ? unknown
  : [Props] extends [In]
    ? unknown
    : { 'the parameter of mapProps does not take the props of the component': In }

/**
 * `styled` in shared code: a tag or a component and its options, then the styles of the component. Its own
 * props are the type argument, or the props that the annotation of a function style names; `theme` is
 * never one of them.
 */
export type SharedStyled<T> = <C extends ElementType, In = unknown>(
  tag: C,
  options?: StyledOptions<unknown, In>
) => <P extends object = object>(
  this: MapPropsFits<ComponentProps<C> & P & StateProps, In>,
  ...styles: SharedStyleInput<T, SharedOwnProps<P>>[]
) => SharedStyledComponent<C, 'theme' extends keyof P ? Omit<P, 'theme'> : P>

/** A set of named styles; it only carries the types. */
export interface SharedSheetDefinition<S extends SharedSheetStyles> {
  /** Never set: it only gives the sheet the names of its entries. */
  readonly entries?: { [K in keyof S]: SharedEntry }
}

/** `StyleSheet` in shared code: it makes sheets of named styles. */
export interface SharedStyleSheet<T> {
  /** A sheet given as an object is its entries, usable at once, with no hook and no theme. */
  create<K extends string>(styles: SharedObjectSheet<K>): { readonly [P in K]: SharedEntry }
  /**
   * A sheet given as a function of the theme: `useStyle` resolves it against the theme, and each name is
   * a handle (`sheet.card`) that the `style` of a styled component resolves with its own theme.
   */
  create<K extends string>(
    styles: (theme: T) => Record<K, SharedStyleObject>
  ): SharedSheetDefinition<Record<K, SharedStyleObject>> & ThemedEntries<K, 'resolve' | 'prepare'>
}

/** The props that apply entries to a styled component: a class name on the web, a style array on React Native. */
export interface SharedApplied {
  /** The class names of the entries, on the web. */
  className?: string
  /** The entries, on React Native. */
  style?: readonly SharedEntry[]
}

/** What `css()` takes in shared code: shared style objects, entries and `css()` results, nothing, and lists of them. */
export type SharedCssArgument =
  | SharedStyleObject
  | SharedEntry
  | false
  | null
  | undefined
  | readonly SharedCssArgument[]

/**
 * `css()` in shared code: one style made once and passed around, from styles or from a tagged template. On
 * the web it is a sheet entry (its text is its class name), on React Native the merged native style.
 */
export interface SharedCss {
  // The styles last, so that a mistake in a style object is reported against a style.
  (template: TemplateStringsArray, ...values: StaticTemplateValue[]): SharedEntry
  (...styles: SharedCssArgument[]): SharedEntry
}

/** `apply` in shared code: the props that put sheet entries and class names on a styled component. */
export type SharedApply = (
  ...entries: (SharedEntry | string | null | undefined | false)[]
) => SharedApplied

/** The styling of one theme shape: the names that both platforms and server components have. */
export interface SharedStyleBase<T> {
  /**
   * The real theme values. In a component of the client: of the nearest provider, else the base theme,
   * else an empty object. In a server component: the base theme, the same in every render; mark a
   * component `'use client'` for the nearest provider's values, its code unchanged.
   */
  useTheme(): T
  /** Makes a styled component of a tag or a component. */
  styled: SharedStyled<T>
  /** A value that a style reads and a setter that changes it with no render: `[left, setLeft] = useStyleValue('10%')`, `{ left }` in a style. On React Native it needs the animated entry and throws without it. */
  useStyleValue: SharedUseStyleValue
  /** Makes sheets of named styles. */
  StyleSheet: SharedStyleSheet<T>
  /** The entries of a sheet; an object sheet is its own entries and is returned as it is. */
  useStyle<K extends string>(sheet: { readonly [P in K]: SharedEntry }): {
    readonly [P in K]: SharedEntry
  }
  /** The entries of a sheet made from a function of the theme, resolved against the nearest provider. */
  useStyle<K extends string>(
    sheet: SharedSheetDefinition<Record<K, SharedStyleObject>> &
      ThemedEntries<K, 'resolve' | 'prepare'>
  ): { [P in K]: SharedEntry }
  useStyle<S extends SharedSheetStyles>(
    sheet: SharedSheetDefinition<S>
  ): { [K in keyof S]: SharedEntry }
  /**
   * Wraps a component, a class component too, so that it renders with `styles` set to `useStyle(sheet)`,
   * read in the wrapper's render. The wrapper takes the props of the component without `styles`,
   * forwards `ref`, keeps the statics and is named `withStyle(Card)`.
   */
  withStyle<K extends string>(sheet: {
    readonly [P in K]: SharedEntry
  }): StyleWrapper<{ readonly [P in K]: SharedEntry }>
  withStyle<K extends string>(
    sheet: SharedSheetDefinition<Record<K, SharedStyleObject>> &
      ThemedEntries<K, 'resolve' | 'prepare'>
  ): StyleWrapper<{ [P in K]: SharedEntry }>
  withStyle<S extends SharedSheetStyles>(
    sheet: SharedSheetDefinition<S>
  ): StyleWrapper<{ [K in keyof S]: SharedEntry }>
  /**
   * Wraps a component, a class component too, so that it renders with `theme` set to `useTheme()`, read
   * in the wrapper's render. The wrapper takes the props of the component without `theme`, forwards
   * `ref`, keeps the statics and is named `withTheme(Card)`.
   */
  withTheme<C extends ComponentType<PropsTaking<ComponentProps<C>, 'theme', T>>>(
    component: C
  ): WrappedComponent<C, 'theme'>
  /** The props that put sheet entries on a styled component: a class name on the web, a style array on React Native. */
  apply: SharedApply
  /** One style made once and passed around: a sheet entry on the web, the merged native style on React Native. Pass it on; do not read it. */
  css: SharedCss
  /** Gives the subtree a theme, merged over the theme above; or, with `themes`, several named themes that the page switches between with an attribute on the web. */
  ThemeProvider<N extends string>(props: ThemeSetProviderProps<T, N>): ReactElement
  ThemeProvider(props: ThemeProviderProps<T>): ReactElement
  /** On the web, the class string of a theme (and a color scheme), for an element the app renders itself; on React Native, an empty string. */
  themeClass(theme: DeepPartial<T>, colorScheme?: ColorScheme): string
  /** A style key for "the nearest theme is this theme", at the top of a style or inside `web` or `native`. On the web it needs `@scope`; on React Native it matches the theme object of the nearest provider. */
  when(theme: DeepPartial<T>, colorScheme?: ColorScheme): ThemeKey
  /** A style key for "the nearest switch shows the theme named `name`" (a provider with `themes`), at the top of a style or inside `web` or `native`. On React Native it matches the name that the nearest provider shows. */
  when(name: string): ThemeKey
  /** A style key for "the nearest color scheme is this one": the nearest theme given that `colorScheme`, else the system preference. */
  whenScheme(scheme: SchemeName): SchemeKey
  /** Registers an animation and returns its name, for `animationName` or `animation` in the `web` part. On React Native the name only: nothing runs it. */
  keyframes(steps: KeyframesInput<T>, options?: KeyframesOptions): string
  /** Makes global styles and returns their handle, for `Global`. */
  globalStyles(styles: GlobalStylesInput<T>): GlobalStyles<T>
  /** Writes global styles while it is rendered, on the web; renders nothing and does nothing on React Native. */
  Global(props: GlobalProps<T>): ReactElement | null
}

/**
 * The option of `createStyle` and `configure` that only React Native reads: `animated` of
 * `umber-style/react-native/animated` runs the animation and transition keys there. The web accepts it
 * and ignores it: its CSS runs them.
 */
export interface MotionOptions {
  /** The animated entry on React Native; `undefined` on the web. */
  animated?: AnimatedDriver
}

export type {
  DefaultStyleOptions,
  DirectionProps,
  GlobalProps,
  StyledOptions,
  ThemeProviderProps,
  ThemeScriptProps,
  ThemeSetProviderProps,
}
export type { PropsTaking, StyleWrapper, WrappedComponent }
export type { StyleOptions } from '@umber-style/react'
export type { SheetEntry, Theme, ThemedEntry }
export type { DefinedTheme, ThemeModes } from '@umber-style/core'
export type { Register, ThemePath } from '@umber-style/core'
export type {
  AlphaColor,
  CachePlugin,
  ColorScheme,
  DeepPartial,
  GlobalInput,
  GlobalStyleObject,
  GlobalStyles,
  GlobalStylesInput,
  KeyframesInput,
  KeyframesOptions,
  KeyframesBlock,
  KeyframesBlocks,
  KeyframesComposition,
  KeyframesContent,
  KeyframesSteps,
  StaticTemplateValue,
  StyleObject,
  StyleTypeOptions,
  ThemedEntries,
} from '@umber-style/core'
export type {
  NestedKey,
  SchemeKey,
  SchemeName,
  StateKey,
  StateName,
  StateProps,
  ThemeKey,
  WebNested,
  WebProperties,
  WebStyleObject,
}

export declare const configure: (options: DefaultStyleOptions & MotionOptions) => void
export declare const styled: SharedStyled<Theme>
export declare const StyleSheet: SharedStyleSheet<Theme>
export declare const useStyle: SharedStyleBase<Theme>['useStyle']
export declare const useTheme: SharedStyleBase<Theme>['useTheme']
export declare const useStyleValue: SharedStyleBase<Theme>['useStyleValue']
export declare const withStyle: SharedStyleBase<Theme>['withStyle']
export declare const withTheme: SharedStyleBase<Theme>['withTheme']
export declare const ThemeProvider: SharedStyleBase<Theme>['ThemeProvider']
/**
 * Lays out what it holds in one direction, `ltr` or `rtl`: a wrapper with the `dir` attribute on the web, a
 * `View` with the `direction` style on React Native. With `rtl()` of `@umber-style/rtl` in `configure`, what
 * the browser or the platform does not mirror is flipped too.
 */
export declare const Direction: (props: DirectionProps) => ReactElement
/**
 * The script that sets the stored theme choice on the document before the first paint: on the web the
 * one of the React binding, on React Native nothing (there is no document), so one source can render it
 * on both.
 */
export declare function ThemeScript(props: ThemeScriptProps): ReactElement | null
export declare const apply: SharedApply
export declare const css: SharedCss
export declare const themeClass: SharedStyleBase<Theme>['themeClass']
export declare const when: SharedStyleBase<Theme>['when']
export declare const whenScheme: SharedStyleBase<Theme>['whenScheme']
export declare const keyframes: SharedStyleBase<Theme>['keyframes']
export declare const globalStyles: SharedStyleBase<Theme>['globalStyles']
export declare const Global: SharedStyleBase<Theme>['Global']
/** `color` at `opacity` (0 to 1): a CSS mix on the web, rgba() on React Native. */
export declare const alpha: (color: string, opacity: number) => string
/** `{ [key]: style }` typed so that it spreads into a web style, for a key that is computed: `web: { ...at(`@media (width >= ${bp})`, { gap: 16 }) }`. */
export declare function at<K extends NestedKey>(key: K, style: WebNested): Record<K, WebNested>
/**
 * The key of a style for "while the element is in the state `name`", for `at`:
 * `...at(state('pressed'), { opacity: 0.7 })`. On the web it is the selector written by hand for it
 * (`&:hover`, `&:active`, `&:focus-visible`, `&:disabled, &[aria-disabled="true"]`); on React Native the
 * binding follows the state of the component.
 */
export declare function state(name: StateName): StateKey
export type { UmberCache, UmberCacheOptions }
/**
 * Makes the cache of a page or a subtree, keyed by `options.key`: the engine's cache with the members a
 * server-rendering set-up reads. The same function as `createCache` of `@umber-style/cache`.
 */
export declare function createCache(options: UmberCacheOptions): UmberCache
/** Marks an object of a theme, and everything under it until a deeper mark, as `variable`: every token is a custom property, which is also the mode with no mark. Gives back the same object, typed as it was and with the mark. */
export declare const variable: typeof coreVariable
/** Marks an object of a theme, and everything under it until a deeper mark, as `fallback`: a custom property read with the base value as the fallback of `var()`. Gives back the same object, typed as it was and with the mark. */
export declare const fallback: typeof coreFallback
/** Marks an object of a theme, and everything under it until a deeper mark, as `val`: the real value is written in the rules, and no variable is declared. Gives back the same object, typed as it was and with the mark. */
export declare const val: typeof coreVal
/** Marks an object of a theme, and everything under it until a deeper mark, as `asIs`: the engine never writes it, so breakpoints, settings and functions stay as they are. Gives back the same object, typed as it was and with the mark. */
export declare const asIs: typeof coreAsIs
/**
 * Writes the token modes of a theme into it, under `$modes`, by dotted path: the marks of `variable()`,
 * `fallback()`, `val()` and `asIs()` in it, and a `$modes` the author wrote (which wins on a path both have).
 * Gives back a copy of the theme with no mark and no symbol key, so it is plain data, typed as the theme
 * with no brand of a mark and a `$modes` that names the path of each mark; a path that the theme does not
 * have is a type error.
 */
export declare const defineTheme: typeof coreDefineTheme
/**
 * `value` times `factor`. A token is typed as the number it is on React Native; on the web it is a
 * `var(--x)` reference and the result is a CSS `calc()` that the browser computes. Percentages are the one
 * string that both platforms compute.
 */
export declare function multiply(value: number, factor: number): number
export declare function multiply(value: SharedPercent, factor: number): number | SharedPercent
/** `value` divided by `divisor`; a `divisor` of 0 throws a `RangeError`. */
export declare function divide(value: number, divisor: number): number
export declare function divide(value: SharedPercent, divisor: number): number | SharedPercent
/** The sum of `values`: all numbers, or all percentages. */
export declare function add(...values: number[]): number
export declare function add(...values: SharedPercent[]): number | SharedPercent
/** `value` minus each of `values`: all numbers, or all percentages. */
export declare function subtract(value: number, ...values: number[]): number
export declare function subtract(
  value: SharedPercent,
  ...values: SharedPercent[]
): number | SharedPercent
/** `value` times -1: a negative margin from a token. */
export declare function negate(value: number): number
export declare function negate(value: SharedPercent): number | SharedPercent
