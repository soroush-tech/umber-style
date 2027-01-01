// What the types of `@umber-style/react-hybrid` share under every export condition: the styling that runs on the
// web and on React Native, `useTheme` with it, and in server components (`shared.server.ts` adds
// `readTheme`, `shared.ts` the context; `ThemeScope`, `useThemeClass`, `CacheProvider`, `useMediaQuery` and
// `useSwitchTheme` and `useSelectTheme` are here too, client references in server components). This file holds
// types and declarations only: it is never loaded.
import type {
  ComponentProps,
  ComponentType,
  ElementType,
  FunctionComponent,
  JSXElementConstructor,
  ReactElement,
  ReactNode,
} from 'react'
import type {
  asIs as coreAsIs,
  ColorScheme,
  DeepPartial,
  defineTheme as coreDefineTheme,
  fallback as coreFallback,
  setNonceSource as coreSetNonceSource,
  GlobalStyles,
  GlobalStylesInput,
  KeyframesInput,
  KeyframesOptions,
  NestedKey,
  SchemeName,
  SharedDeg,
  SharedEm,
  SharedMs,
  SharedObjectSheet,
  SharedPercent,
  SharedPx,
  SharedRem,
  SharedS,
  SharedSchemeKey,
  SharedSheetStyles,
  SharedStateKey,
  SharedStateStyle,
  SharedStyleInput,
  SharedStyleObject,
  SharedStyleValue,
  SharedTurn,
  SharedLengthThemeKey,
  SharedTheme,
  SheetEntry,
  StateName,
  StaticTemplateValue,
  ThemedEntries,
  ThemedEntry,
  ThemeKey,
  val as coreVal,
  variable as coreVariable,
  WebNested,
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
  ThemeScopeProps,
  CacheProviderProps,
  SelectThemeResult,
  SwitchThemeResult,
  ThemeScriptProps,
  ThemeSetProviderProps,
  UmberCache,
  UmberCacheOptions,
  WrappedComponent,
} from '@umber-style/react'
import type {
  AnimatedDriver,
  MediaQueryOptions,
  NativeSheetEntry,
  StateProps,
} from '@umber-style/core/internal'

/** The setter of `useStyleValue` in shared code: a new value of the kind the first one was, or a function of the value before. It renders nothing. */
export type SharedStyleValueSetter<V extends number | SharedPercent = number | SharedPercent> = (
  next: V | ((previous: V) => V)
) => void

/**
 * `useStyleValue` in shared code: `useStyleValue(10)` or `useStyleValue('10%')` gives `[value, setValue]`.
 * The value goes straight into a style, `{ left }`; `setValue('40%')` or `setValue((previous) => ...)`
 * changes it with no render, and a number stays a number, a percentage a percentage. On React Native
 * without the animated entry (`animated`) it is a plain value that renders the caller per set.
 */
export interface SharedUseStyleValue {
  (initial: number): [SharedStyleValue<number>, SharedStyleValueSetter<number>]
  (initial: SharedPercent): [SharedStyleValue<SharedPercent>, SharedStyleValueSetter<SharedPercent>]
}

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

/**
 * The `as` that the component whose props are `Base` declares itself, else `ElementType`: it has none, or
 * one of any element type, as a styled component has.
 */
type AsProp<Base> = Base extends { as?: infer As }
  ? unknown extends As
    ? ElementType
    : As
  : ElementType

/**
 * The props of the component that is given to `as`. Written as a conditional, not as `ComponentProps<As>`,
 * so it is not computed for an element that gives no `as`. A component whose props are `any` adds none:
 * with them, an inline handler of the call would have no type.
 */
type AsTargetProps<As> =
  As extends JSXElementConstructor<infer Props> ? (0 extends 1 & Props ? object : Props) : object

/**
 * The props of `Base` that neither the component in `as` nor `P` names, required where `Base` requires
 * them: a component that takes the props of the styled component is assignable to its type only where this
 * form asks for no less. A conditional on `As`, so they are not computed where two styled component types
 * are compared, which costs the type checker much.
 */
type BaseProps<Base, P, As> =
  As extends JSXElementConstructor<never>
    ? Omit<Base, keyof P | keyof AsTargetProps<As> | 'as' | 'style'>
    : object

/**
 * The call of a shared component with a component in `as`, which both platforms take (React Native takes
 * no tag name): the props of that component, the component's own `P` over them, a shared `style`, and the
 * props of `Base`, the component it was made from, that neither names. Those are there for an inline
 * handler: JSX keeps the first form that takes a call, also one that does not name the handler, whose
 * parameter would then have no type. Where the props do not fit this form, the next one is tried: the
 * props of `Base`.
 *
 * The constraint of `As` is every component type of `ElementType`. A narrower one, such as
 * `JSXElementConstructor<never>`, refuses a component that takes the props of the styled component where
 * its type is expected. And where no component is inferred, `As` is the constraint, whose props are `any`:
 * the form then has the props of `Base`, which give a literal of a generic call in the call its type.
 */
type CallWithAs<P extends object, Base> = <As extends Exclude<ElementType, string>>(
  props: { as: As; style?: SharedStyleProp } & P &
    Omit<AsTargetProps<As>, keyof P | 'as' | 'style'> &
    BaseProps<Base, P, As>
) => ReactNode

/**
 * A component that `styled` made in shared code: the props of its tag and its own, the state props, with
 * `as` and a shared `style`. With a component in `as`, it also takes the props of that component, unless
 * the tag declares an `as` of its own that is narrower than `ElementType`.
 */
export type SharedStyledComponent<
  C extends ElementType,
  P extends object,
> = (ElementType extends AsProp<ComponentProps<C>>
  ? CallWithAs<P & StateProps, ComponentProps<C>>
  : unknown) &
  // Last, so `ComponentProps` of a styled component reads the props of its tag.
  FunctionComponent<SharedComponentProps<C, P> & StateProps>

/** What a library exports of a shared styled component: the same props without the state props. */
export type SharedPublicComponent<
  C extends ElementType,
  P extends object,
> = (ElementType extends AsProp<ComponentProps<C>> ? CallWithAs<P, ComponentProps<C>> : unknown) &
  FunctionComponent<SharedComponentProps<C, P>>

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
export type SharedStyled<T, K extends PropertyKey = SharedLengthThemeKey> = <
  C extends ElementType,
  In = unknown,
>(
  tag: C,
  options?: StyledOptions<unknown, In>
) => <P extends object = object>(
  this: MapPropsFits<ComponentProps<C> & P & StateProps, In>,
  ...styles: SharedStyleInput<NoInfer<SharedTheme<T, K>>, SharedOwnProps<P>>[]
) => SharedStyledComponent<C, 'theme' extends keyof P ? Omit<P, 'theme'> : P>

/** A set of named styles; it only carries the types. */
export interface SharedSheetDefinition<S extends SharedSheetStyles> {
  /** Never set: it only gives the sheet the names of its entries. */
  readonly entries?: { [K in keyof S]: SharedEntry }
}

/** `StyleSheet` in shared code: it makes sheets of named styles. */
export interface SharedStyleSheet<T, K extends PropertyKey = SharedLengthThemeKey> {
  /**
   * A sheet given as a function of the theme: `useStyle` resolves it against the theme, and each name is
   * a handle (`sheet.card`) that the `style` of a styled component resolves with its own theme.
   */
  create<N extends string>(
    styles: (theme: NoInfer<SharedTheme<T, K>>) => Record<N, SharedStyleObject>
  ): SharedSheetDefinition<Record<N, SharedStyleObject>> & ThemedEntries<N, 'resolve' | 'prepare'>
  /** A sheet given as an object is its entries, usable at once, with no hook and no theme. */
  create<N extends string>(styles: SharedObjectSheet<N>): { readonly [P in N]: SharedEntry }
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
export interface SharedStyleBase<T, K extends PropertyKey = SharedLengthThemeKey> {
  /**
   * The real theme values. In a component of the client: of the nearest provider, else the base theme,
   * else an empty object. In a server component: the base theme, the same in every render; mark a
   * component `'use client'` for the nearest provider's values, its code unchanged.
   */
  useTheme(): T
  /** Makes a styled component of a tag or a component. */
  styled: SharedStyled<T, K>
  /** A value that a style reads and a setter that changes it with no render: `[left, setLeft] = useStyleValue('10%')`, `{ left }` in a style. On React Native without the animated entry it is a plain value that renders the caller per set. */
  useStyleValue: SharedUseStyleValue
  /** Makes sheets of named styles. */
  StyleSheet: SharedStyleSheet<T, K>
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
  whenScheme<S extends SchemeName>(scheme: S): `@scheme ${S}`
  /** Registers an animation and returns its name, for `animationName` or `animation` in the `web` part. On React Native the name only: nothing runs it. */
  keyframes(steps: KeyframesInput<SharedTheme<T, K>>, options?: KeyframesOptions): string
  /** Makes global styles and returns their handle, for `Global`. */
  globalStyles(styles: GlobalStylesInput<SharedTheme<T, K>>): GlobalStyles<SharedTheme<T, K>>
  /** Writes global styles while it is rendered, on the web; renders nothing and does nothing on React Native. */
  Global(props: GlobalProps<SharedTheme<T, K>>): ReactElement | null
}

/**
 * The options of `createStyle` and `configure` that only React Native reads: `animated` of
 * `umber-style/react-native/animated` runs the animation and transition keys there, and `remBase` is what
 * `1rem` is. The web accepts them and ignores them: its CSS runs the animations and the browser knows `rem`.
 */
export interface MotionOptions {
  /** The animated entry on React Native; `undefined` on the web. */
  animated?: AnimatedDriver
  /** The font size, in density-independent pixels, that `1rem` is on React Native; default 16. Ignored on the web. */
  remBase?: number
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
export type {
  CacheProviderProps,
  MediaQueryOptions,
  SelectThemeResult,
  SwitchThemeResult,
  ThemeScopeProps,
}
export type { StyleOptions } from '@umber-style/react'
export type { SheetEntry, Theme, ThemedEntry }
export type {
  DefinedTheme,
  SharedDeg,
  SharedEm,
  SharedKey,
  SharedLengthThemeKey,
  SharedMs,
  SharedObjectSheet,
  SharedPercent,
  SharedProperties,
  SharedPx,
  SharedRem,
  SharedS,
  SharedSchemeKey,
  SharedSheetInput,
  SharedSheetStyles,
  SharedStateKey,
  SharedStateStyle,
  SharedStyleFunction,
  SharedAnyStyleInput,
  SharedStyleInput,
  SharedStyleObject,
  SharedStyleResult,
  SharedStyleValue,
  SharedTurn,
  SharedTheme,
  ThemeModes,
} from '@umber-style/core'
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
  AnimatedDriver,
  NativeSheetEntry,
  NestedKey,
  SchemeName,
  StateName,
  StateProps,
  ThemeKey,
  WebNested,
}
export type { SchemeKey, StateKey, WebProperties, WebStyleObject } from '@umber-style/core'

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
 * `View` with the `direction` style on React Native. With `rtl()` of `@umber-style/rtl` in `configure`, the
 * styles that plugin lists for the web or for React Native are flipped too.
 */
export declare const Direction: (props: DirectionProps) => ReactElement
/**
 * The script that sets the stored theme choice on the document before the first paint: on the web the
 * one of the React binding, on React Native nothing (there is no document), so one source can render it
 * on both.
 */
export declare function ThemeScript(props: ThemeScriptProps): ReactElement | null
/**
 * On the web, the wrapper of the nearest nested provider again around its children, for portal content; on
 * React Native, and under the outermost provider, its children. In server components it is a client
 * reference: render it, and a client component renders the scope.
 */
export declare function ThemeScope(props: ThemeScopeProps): ReactElement
/**
 * On the web, the class string of the wrapper of the nearest nested provider; undefined under the
 * outermost provider, or none, and on React Native. A hook: in server components it is a client reference.
 */
export declare function useThemeClass(): string | undefined
/** On the web, gives the subtree its cache: the rules of its components go there; on React Native, its children. In server components it is a client reference. */
export declare function CacheProvider(props: CacheProviderProps): ReactElement
/** Whether the media query matches: the window on React Native, `matchMedia` on the web, where a server render gives `defaultMatches`, false when it is not given. A hook: in server components it is a client reference. */
export declare function useMediaQuery(query: string, options?: MediaQueryOptions): boolean
/** The switch of a theme set: the chosen name and the function that chooses another; with a `switchKey` that of the nested provider that has it, with none the switch of the page. On the web it works through an attribute and `localStorage`, on React Native in memory. A hook: in server components it is a client reference. */
export declare function useSwitchTheme<Themes extends object = Record<string, unknown>>(
  switchKey?: string
): SwitchThemeResult<Themes>
/** `useSwitchTheme` for a picker: `[current, setTheme, themes]`, where `themes` are the names of the switch, and `'system'` when it can follow the device. A hook: in server components it is a client reference. */
export declare function useSelectTheme<Themes extends object = Record<string, unknown>>(
  switchKey?: string
): SelectThemeResult<Themes>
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
/** The body of a state or color scheme key given to `at`, or nothing. */
type MaybeStateStyle = SharedStateStyle | null | undefined | false
/**
 * `{ [key]: style }` typed so that it spreads into a style, for a key that is computed. With a state or a
 * color scheme key the body is a shared style (no web-only key, no `web` or `native` part), so
 * `...at(state('pressed'), { opacity: 0.7 })` is valid at the top of a style; any other key takes a web
 * style, in `web`: `web: { ...at(`@media (width >= ${bp})`, { gap: 16 }) }`.
 */
export declare function at<K extends SharedStateKey>(
  key: K,
  style: MaybeStateStyle
): Record<K, MaybeStateStyle>
export declare function at<K extends SharedSchemeKey>(
  key: K,
  style: MaybeStateStyle
): Record<K, MaybeStateStyle>
export declare function at<K extends NestedKey>(key: K, style: WebNested): Record<K, WebNested>
/**
 * The key of a style for "while the element is in the state `name`", for `at`:
 * `...at(state('pressed'), { opacity: 0.7 })`. On the web it is the selector written by hand for it
 * (`&:hover`, `&:active`, `&:focus-visible`, `&:disabled, &[aria-disabled="true"]`); on React Native the
 * binding follows the state of the component.
 */
export declare function state<N extends StateName>(name: N): `@state ${N}`
export type { NonceSource } from '@umber-style/react'
/**
 * Registers where the nonce of a request comes from, for the style elements of the server-components build of
 * the web binding. The web, the server build and React Native all export it; on React Native nothing reads it.
 */
export declare const setNonceSource: typeof coreSetNonceSource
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
 * `var(--x)` reference and the result is a CSS `calc()` that the browser computes. A percentage and the
 * values of `rem()`, `em()`, `s()`, `deg()` and `turn()` keep their unit.
 */
export declare function multiply(value: number, factor: number): number
export declare function multiply(value: SharedPercent, factor: number): number | SharedPercent
export declare function multiply(value: SharedRem, factor: number): number | SharedRem
export declare function multiply(value: SharedEm, factor: number): SharedEm
export declare function multiply(value: SharedS, factor: number): SharedS
export declare function multiply(value: SharedDeg, factor: number): SharedDeg
export declare function multiply(value: SharedTurn, factor: number): SharedTurn
/** `value` divided by `divisor`; a `divisor` of 0 throws a `RangeError`. */
export declare function divide(value: number, divisor: number): number
export declare function divide(value: SharedPercent, divisor: number): number | SharedPercent
export declare function divide(value: SharedRem, divisor: number): number | SharedRem
export declare function divide(value: SharedEm, divisor: number): SharedEm
export declare function divide(value: SharedS, divisor: number): SharedS
export declare function divide(value: SharedDeg, divisor: number): SharedDeg
export declare function divide(value: SharedTurn, divisor: number): SharedTurn
/** The sum of `values`, all of one unit: numbers, percentages, `rem`, `em`, seconds or angles (`deg()` with `turn()`). */
export declare function add(...values: number[]): number
export declare function add(...values: SharedPercent[]): number | SharedPercent
export declare function add(...values: SharedRem[]): number | SharedRem
export declare function add(...values: SharedEm[]): SharedEm
export declare function add(...values: SharedS[]): SharedS
export declare function add(...values: SharedTurn[]): SharedTurn
export declare function add(...values: (SharedDeg | SharedTurn)[]): SharedDeg
/** `value` minus each of `values`, all of one unit, as for `add`. */
export declare function subtract(value: number, ...values: number[]): number
export declare function subtract(
  value: SharedPercent,
  ...values: SharedPercent[]
): number | SharedPercent
export declare function subtract(value: SharedRem, ...values: SharedRem[]): number | SharedRem
export declare function subtract(value: SharedEm, ...values: SharedEm[]): SharedEm
export declare function subtract(value: SharedS, ...values: SharedS[]): SharedS
export declare function subtract(value: SharedTurn, ...values: SharedTurn[]): SharedTurn
export declare function subtract(
  value: SharedDeg | SharedTurn,
  ...values: (SharedDeg | SharedTurn)[]
): SharedDeg
/** `value` times -1: a negative margin from a token. */
export declare function negate(value: number): number
export declare function negate(value: SharedPercent): number | SharedPercent
export declare function negate(value: SharedRem): number | SharedRem
export declare function negate(value: SharedEm): SharedEm
export declare function negate(value: SharedS): SharedS
export declare function negate(value: SharedDeg): SharedDeg
export declare function negate(value: SharedTurn): SharedTurn
/**
 * `value` as a length in `rem`, for a length key of a strict shared style: `rem(14)` is `'14rem'` on the web
 * and, on React Native, where the value is a number, 14 times the `remBase` of `configure` (16 by default).
 * Several values are an array in order: `rem(1, 2)` is `['1rem', '2rem']`. A value that is not a finite
 * number throws. `SharedTheme` reads a `rem()` value in a theme as a number, wherever it is.
 */
export declare function rem(value: number): SharedRem
export declare function rem<V extends [number, number, ...number[]]>(
  ...values: V
): { [I in keyof V]: SharedRem }
export declare function rem(...values: number[]): SharedRem | SharedRem[]
/**
 * `value` as a length in `px`, for a length key of a strict shared style or a theme: `px(4)` is `'4px'` on the
 * web and the number 4 on React Native. Several values are an array in order. Only `px()` makes the type
 * a strict style takes: a `'10px'` written by hand is still an error. `SharedTheme` reads a `px()` value in
 * a theme as a number, wherever it is. A value that is not a finite number throws.
 */
export declare function px(value: number): SharedPx
export declare function px<V extends [number, number, ...number[]]>(
  ...values: V
): { [I in keyof V]: SharedPx }
export declare function px(...values: number[]): SharedPx | SharedPx[]
/**
 * `value` as a duration in milliseconds: `ms(200)` is `'200ms'` on the web and the number 200 on React Native.
 * Several values are an array in order. `SharedTheme` reads an `ms()` value in a theme as a number.
 */
export declare function ms(value: number): SharedMs
export declare function ms<V extends [number, number, ...number[]]>(
  ...values: V
): { [I in keyof V]: SharedMs }
export declare function ms(...values: number[]): SharedMs | SharedMs[]
/**
 * `value` as a length in `em`: `em(-0.05)` is `'-0.05em'` on both platforms; a React Native styled component reads it
 * against the font size of its element, and a style sheet there leaves it out. Several values are an array in order. `SharedTheme` keeps it a `SharedEm`.
 */
export declare function em(value: number): SharedEm
export declare function em<V extends [number, number, ...number[]]>(
  ...values: V
): { [I in keyof V]: SharedEm }
export declare function em(...values: number[]): SharedEm | SharedEm[]
/**
 * `value` as a duration in seconds: `s(0.2)` is `'0.2s'` on the web and the number 200 (milliseconds) on React
 * Native. Several values are an array in order. `SharedTheme` reads an `s()` value in a theme as a number.
 */
export declare function s(value: number): SharedS
export declare function s<V extends [number, number, ...number[]]>(
  ...values: V
): { [I in keyof V]: SharedS }
export declare function s(...values: number[]): SharedS | SharedS[]
/**
 * `value` as an angle in degrees: `deg(45)` is `'45deg'` on both platforms, which a rotation in a transform
 * takes. Several values are an array in order.
 */
export declare function deg(value: number): SharedDeg
export declare function deg<V extends [number, number, ...number[]]>(
  ...values: V
): { [I in keyof V]: SharedDeg }
export declare function deg(...values: number[]): SharedDeg | SharedDeg[]
/**
 * `value` as an angle in turns: `turn(0.25)` is `'0.25turn'` on the web and `'90deg'` on React Native.
 * Several values are an array in order. `SharedTheme` reads a `turn()` value in a theme as a `SharedDeg`.
 */
export declare function turn(value: number): SharedTurn
export declare function turn<V extends [number, number, ...number[]]>(
  ...values: V
): { [I in keyof V]: SharedTurn }
export declare function turn(...values: number[]): SharedTurn | SharedTurn[]
