import type {
  BindingOptions,
  Cache,
  ColorScheme,
  DeepPartial,
  GlobalInput,
  GlobalStyles,
  GlobalStylesInput,
  KeyframesInput,
  KeyframesOptions,
  PropsTaking,
  SchemeKey,
  SchemeName,
  StaticTemplateValue,
  StylerOptions,
  ThemedEntries,
  ThemedEntry,
  ThemeInput,
  ThemeKey,
  WrapperOwnStatics,
} from '@umber-style/core'
import type { StateProps } from '@umber-style/core/internal'
import type { ImageStyle, TextStyle, ViewStyle } from 'react-native'
import type {
  LayoutDriver,
  NativeElementStyle,
  NativeObjectSheet,
  NativeSheetEntry,
  NativeSheetMark,
  NativeSheetStyles,
  NativeStyleInput,
  NativeStyleObject,
  NativeTheme,
  Percent,
  platformStyleSheet,
} from './native'
import type {
  ComponentProps,
  ComponentPropsWithRef,
  ComponentType,
  Context,
  ElementType,
  FunctionComponent,
  ReactElement,
  ReactNode,
} from 'react'
import type { OptionalTheme, StyledComponent } from './asTypes'

/**
 * The options of `createStyle`: the same as on the web, so one call runs on both, and `remBase`. Only
 * `remBase`, `lengthKeys` and `hasInputMemo` are used: a theme value under one of `lengthKeys` (default `space`,
 * `sizes`, `radii`, `fontSizes`, `borderWidths`) that is a length in `px`, `rem` or no unit is a number.
 */
export interface StyleOptions<T = never> extends BindingOptions<T> {
  /** The font size, in density-independent pixels, that `1rem` is, in a theme and in a style. Default 16. */
  remBase?: number
  /**
   * `animated` of `@umber-style/react-native/animated`: the `animation*` and `transition*` keys of a style
   * then run, through the animation library that entry drives. Without it they are dropped, with a
   * development warning.
   */
  animated?: AnimatedDriver
}

/** What one styling needs to make its `Motion`: the base of `rem` and the base theme. */
export interface MotionContext {
  /** The font size that `1rem` is, for the lengths in the steps of an animation. */
  readonly remBase: number
  /** The base theme as it was given, for the steps of an animation that are a function of the theme. */
  readonly readTheme: () => object
}

/** How one styling runs animations: what `AnimatedDriver.bind` makes. */
export interface Motion {
  /**
   * Translates, in place, the animation and transition keys of one level of a style into what the
   * animation library takes: the shorthands expanded, a name of `keyframes` turned into its steps, times
   * and easings read. A value that cannot be read is dropped, with a development warning that names `name`.
   */
  translate(style: Record<string, unknown>, name: string | undefined): void
  /** `style` for a user who asked for less motion: no animation and no transition (see the docs). */
  reduce(style: NativeStyleObject): NativeStyleObject
  /** The animated form of `component` that the library makes, made once for each component. */
  wrap(component: ElementType): ElementType
  /** Whether `component` is one of the library's own animated components, such as `Animated.View`. */
  isAnimated(component: ElementType): boolean
  /** The library's hook of a shared value: `initial` is its first number, and the value is made once for the component. */
  useValue(initial: number | Percent): NativeStyleValue<number | Percent>
  /** Whether `value` is a shared value of the library (read without reading its number). */
  isValue(value: unknown): boolean
}

/**
 * The value `animated` of `@umber-style/react-native/animated`, which `createStyle(theme, { animated })`
 * and `configure({ animated })` take. Its members are for the binding, not for an app.
 */
export interface AnimatedDriver extends LayoutDriver {
  /** Makes the `Motion` of one styling. */
  bind(context: MotionContext): Motion
}

// Fills the driver of the shared types of `umber-style` in every program that loads this binding, beside
// the styles that `./native/nativeStyle.ts` fills; a program without it keeps the core's opaque driver.
declare module '@umber-style/core' {
  interface NativeStyleTypes {
    driver: AnimatedDriver
  }
}

/**
 * The options of `styled(tag, options)`: the label of the component, and which props reach the element. `In`
 * is the parameter of `mapProps`, which `styled(tag, options)` captures to check it against the props of the
 * component; where nothing is captured, `mapProps` takes any function of any props.
 */
export interface StyledOptions<In = never> extends StylerOptions {
  /** Whether a prop is forwarded. Default: every prop but `as`, `theme` and `style`. */
  shouldForwardProp?: (prop: string) => boolean
  /**
   * Called once per render, before anything else in the component, with the props it received; what it
   * returns is the props the component uses from then on: for its function styles, `style`, `as`,
   * the filter and the element. It is pure and calls no hook (it runs before the component's own), and
   * it returns what it does not change, `ref` and `children` included. Annotate the parameter with the
   * component's props: the factory checks that the props of the component fit it. The result is checked
   * only where it is annotated with the props it gives. `styled(Inner)` over a styled component runs its
   * own `mapProps` first, then the inner one's, as the inner component renders.
   */
  mapProps?: (props: In) => object
}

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
 * A shared value of Reanimated 4, copied by shape so that the types of the binding need no import of the
 * library: a `SharedValue<V>` is a `NativeStyleValue<V>` and the other way round. `useStyleValue` returns one.
 */
export interface NativeStyleValue<V = unknown> {
  /** The current value: read it in a worklet or an event handler, never while rendering. */
  value: V
  /** The current value, as `value` reads it. */
  get(): V
  /** Sets the value: to a value, to a function of the previous one, or to an animation such as `withTiming(...)`. */
  set(value: V | ((value: V) => V)): void
  /** Calls `listener` on each change of the value. */
  addListener: (listenerID: number, listener: (value: V) => void) => void
  /** Stops the listener `listenerID`. */
  removeListener: (listenerID: number) => void
  /** Changes the value in place. */
  modify: (modifier?: (value: V) => V, forceUpdate?: boolean) => void
}

/** What a style takes in place of `V`: `V` itself, or a shared value that holds one (`useStyleValue`, `useDerivedValue`). */
type LiveOr<V> = V | Pick<NativeStyleValue<NonNullable<V>>, 'value' | 'get'>

/** An item of `transform`, each of its values taking a shared value as well. */
type LiveTransformItem<I> = I extends unknown ? { [K in keyof I]: LiveOr<I[K]> } : never

/** `transform` as a list whose items take shared values; text is as it is. */
type LiveTransform<V> = V extends readonly (infer I)[] ? readonly LiveTransformItem<I>[] : V

/**
 * A style object of the `style` prop: a native style whose top-level values (and the values of the items
 * of `transform`) may be shared values. A styled component given one renders the animated form of its
 * component (see `useStyleValue`).
 */
export type NativeLiveStyleObject = {
  [K in keyof NativeElementStyle]?: K extends 'transform'
    ? LiveTransform<NativeElementStyle[K]>
    : LiveOr<NativeElementStyle[K]>
}

/**
 * What the `style` prop of a styled component takes: style objects (sheet entries are such objects, and a
 * value may be a shared value) and handles of a sheet made from a function of the theme (`sheet.card`),
 * in arrays, with falsy values dropped.
 */
type StyleItem = NativeLiveStyleObject | ThemedEntry | false | null | readonly StyleProp[]
/** What the `style` prop of a styled component takes, or nothing. */
export type StyleProp = StyleItem | undefined

/**
 * What a `style` prop that takes sheet entries only takes, for a component whose style is of the kind
 * `S` (a `View` by default): an entry of the binding (of `StyleSheet.create` or `useStyle`, with the keys
 * of `S`), a handle of a sheet made from a function of the theme (`sheet.card`), `false`, `null`,
 * `undefined`, and lists of them, nested. A plain style object and a style of the platform's own
 * `StyleSheet.create` are type errors (they have no mark of the binding); `StyleProp` takes them.
 */
export type SheetStyleProp<S extends ViewStyle | TextStyle | ImageStyle = ViewStyle> =
  | (Pick<NativeStyleObject, keyof S & keyof NativeStyleObject> & NativeSheetMark)
  | ThemedEntry
  | false
  | null
  | undefined
  | readonly SheetStyleProp<S>[]

export type { StateProps, StyledComponent }

/**
 * `styled` of a theme `T`: a tag and options, then the styles of the component. A function style that annotates
 * `theme` names it among the props `P`, and the component reads the theme of its provider, not a prop: a second
 * form, added so a generic wrapper keeps its `StyledComponent<C, P>`, takes an element with no `theme`.
 */
export type Styled<T> = <C extends ElementType, In = unknown>(
  tag: C,
  options?: StyledOptions<In>
) => <P extends object = object>(
  this: MapPropsFits<ComponentProps<C> & P & StateProps, In>,
  ...styles: NativeStyleInput<T, P>[]
) => StyledComponent<C, P> &
  ('theme' extends keyof P ? StyledComponent<C, OptionalTheme<P>> : unknown)

/** A set of named styles; `E` is what one of them becomes. */
export interface SheetDefinition<S extends NativeSheetStyles, E> {
  /** Never set at run time: it only carries the types. */
  readonly entries?: { [K in keyof S]: E }
}

/** The props of `ThemeProvider`: the theme of the subtree and its color scheme, and the props of the web that are ignored. */
export interface ThemeProviderProps<T> {
  /**
   * The theme, or the part of it that this subtree changes; or a function of the theme above (the base
   * theme, or an empty object, for the outermost provider) that returns it. It is merged over the theme above.
   */
  readonly theme: ThemeInput<T>
  /** The color scheme of this subtree, for `whenScheme`: `light` or `dark`; `light dark` keeps the one above. */
  readonly colorScheme?: ColorScheme
  /** Ignored on React Native. */
  readonly className?: string
  /** Accepted and ignored: there are no classes on React Native, so the provider never renders an element. */
  readonly isRoot?: boolean
  /** The subtree that the theme applies to. */
  readonly children?: ReactNode
}

/**
 * The props of a `ThemeProvider` that has several named themes: `themes` instead of `theme`. `N` is the
 * names of `themes`, inferred from the keys. On React Native there is no attribute or script: the
 * outermost provider shows the name chosen with `useSwitchTheme()`, else `defaultTheme` (for `'system'`, the
 * name that the platform's color scheme picks, rendering again when the scheme changes); a nested one with a
 * `switchKey` has a switch of its own, and one without follows the provider above. The choice is kept in memory.
 */
export interface ThemeSetProviderProps<T, N extends string = string> {
  /** One theme for each name, each merged over the theme above as `theme` is. */
  readonly themes: { readonly [K in N]: K extends 'system' ? never : ThemeInput<T> }
  /** The name shown, or `'system'` to follow the platform's color scheme. The outermost provider may leave it out: `'system'` when `system` is given, else the first name. Required on a provider with a `switchKey`; a nested provider that follows the switch above takes its default when it has none. */
  readonly defaultTheme?: NoInfer<N> | 'system'
  /** The name to show, which controls the provider: it ignores the switch. */
  readonly theme?: NoInfer<N>
  /** A nested provider only: a key, unique in the app, that makes it a switch of its own; `useSwitchTheme(switchKey)` finds it. */
  readonly switchKey?: string
  /** The color scheme of each name, for `whenScheme`. By default `light` and `dark` (and the names `system` picks) have their own. */
  readonly colorSchemes?: { readonly [K in NoInfer<N>]?: ColorScheme }
  /** Turns on following the platform: `true` for `light` and `dark`, or the two names. Left out, only `defaultTheme="system"` follows it, and a follower takes that of the provider above. */
  readonly system?: boolean | { readonly light: NoInfer<N>; readonly dark: NoInfer<N> }
  /** Accepted and ignored: there is no element or storage on React Native, so one source runs on both. */
  readonly attribute?: `data-${string}`
  /** Accepted and ignored on React Native. */
  readonly storageKey?: string
  readonly colorScheme?: never
  readonly isRoot?: never
  /** Ignored on React Native. */
  readonly className?: string
  /** The subtree that the themes apply to. */
  readonly children?: ReactNode
}

/** The theme set of a provider that was given `themes`: the same names, default, attribute, storage key and system choice as the web, and the whole merged theme of each name. */
export interface ThemeSet<T> {
  readonly names: readonly string[]
  readonly defaultTheme: string
  readonly attribute: string
  readonly storageKey: string
  readonly system: { readonly light: string; readonly dark: string } | undefined
  readonly colorSchemes: Readonly<Record<string, ColorScheme>>
  readonly themes: Readonly<Record<string, T>>
}

/** The props of `CacheProvider`: the same as on the web, so that one source compiles for both. */
export interface CacheProviderProps {
  /** A cache of the web engine: React Native writes no CSS, so it is not read. */
  readonly value: Cache
  /** What it renders, as it is. */
  readonly children?: ReactNode
}

/** The props of `ThemeScope`: the same as on the web, so one source runs on both. */
export interface ThemeScopeProps {
  /** What it renders, as it is. */
  readonly children?: ReactNode
}

/** The props of `Global`: the same as on the web, so one source runs on both; they are not used. */
export interface GlobalProps<T> {
  /** The global styles of the web: accepted, and nothing is written. */
  readonly styles: GlobalInput<T>
}

/** What `css()` takes on React Native: native style objects, nothing, and lists of them. */
export type NativeCssArgument =
  | NativeStyleObject
  | null
  | undefined
  | false
  | readonly NativeCssArgument[]

/** `css()` on React Native: one native style, from styles or from a tagged template. */
export interface NativeCssFunction {
  // The styles last, so that a mistake in a style object is reported against a style.
  (template: TemplateStringsArray, ...values: StaticTemplateValue[]): NativeStyleObject
  (...styles: NativeCssArgument[]): NativeStyleObject
}

/** The platform StyleSheet, with a `create` that registers the styles, and resolves them with the theme when they are a function of it. */
export type NativeStyleSheet<T> = Omit<typeof platformStyleSheet, 'create'> & {
  /** A sheet given as an object is registered with the platform on first read and is its registered styles, usable at once, with no hook and no theme. */
  create<K extends string>(styles: NativeObjectSheet<K>): { readonly [P in K]: NativeSheetEntry }
  /**
   * A sheet given as a function of the theme: `useStyle` resolves it against the theme, and each name is
   * a handle (`sheet.card`) that the `style` of a styled component resolves with its own theme.
   */
  create<K extends string>(
    styles: (theme: T) => Record<K, NativeStyleObject>
  ): SheetDefinition<Record<K, NativeStyleObject>, NativeSheetEntry> &
    ThemedEntries<K, 'resolve' | 'prepare'>
}

/**
 * Every type of the core that the declarations of this package name: a library that depends on this
 * binding alone can hand on an API as a value, and its declarations name these types through this
 * package (#108).
 */
export type {
  BindingOptions,
  Cache,
  ColorScheme,
  DeepPartial,
  DeepPartialObject,
  GlobalInput,
  GlobalStyles,
  GlobalStylesInput,
  KeyframesInput,
  KeyframesOptions,
  PropsTaking,
  SchemeKey,
  SchemeName,
  StaticTemplateValue,
  StylerOptions,
  ThemeInput,
  ThemeKey,
  ThemedEntries,
  ThemedEntry,
  WrapperOwnStatics,
} from '@umber-style/core'

/**
 * What `withStyle(sheet)` returns: it wraps a component whose `styles` prop takes `Styles`, the native
 * style objects that `useStyle(sheet)` returns.
 */
export type StyleWrapper<Styles> = <
  C extends ComponentType<PropsTaking<ComponentProps<C>, 'styles', Styles>>,
>(
  component: C
) => WrappedComponent<C, 'styles'>

/**
 * A component that `withTheme` or `withStyle` made from the component `C`: the props of `C` and its `ref`
 * without `Name`, which it gives itself, and the statics of `C` that are not React's.
 */
export type WrappedComponent<C extends ElementType, Name extends string> = FunctionComponent<
  Omit<ComponentPropsWithRef<C>, Name>
> &
  Omit<C, WrapperOwnStatics>

/**
 * The styling of the theme shape `T` on React Native. What reads the theme (`useTheme`, a style function,
 * a sheet made from a function, `ThemeContext`) gets it as React Native holds it, `NativeTheme<T>`:
 * lengths are numbers. What takes a theme (`ThemeProvider`, `when`) takes `T`.
 */
export interface NativeStyle<T> {
  /** Makes a styled component from a component and its styles. */
  styled: Styled<NativeTheme<T>>
  /** The platform StyleSheet, whose `create` also takes a function of the theme. */
  StyleSheet: NativeStyleSheet<NativeTheme<T>>
  /**
   * A shared value of Reanimated for the `style` prop, and its setter: `[value, setValue]`, as `useState`
   * gives them. `value` is the library's own shared value and `setValue` its `set` (stable); setting it
   * renders nothing. Without the animated entry (`animated`) it is a plain value that renders the caller per set.
   */
  useStyleValue: UseStyleValue
  /** The styles of a sheet; an object sheet is its own registered styles and is returned as it is. */
  useStyle<K extends string>(sheet: { readonly [P in K]: NativeSheetEntry }): {
    readonly [P in K]: NativeSheetEntry
  }
  useStyle<K extends string>(
    sheet: SheetDefinition<Record<K, NativeStyleObject>, NativeSheetEntry> &
      ThemedEntries<K, 'resolve' | 'prepare'>
  ): { [P in K]: NativeSheetEntry }
  useStyle<S extends NativeSheetStyles>(
    sheet: SheetDefinition<S, NativeSheetEntry>
  ): {
    [K in keyof S]: NativeSheetEntry
  }
  /**
   * Wraps a component, a class component too, so that it renders with `styles` set to `useStyle(sheet)`,
   * read in the wrapper's render: it follows the providers, the window and the color scheme as the hook
   * does. The sheet is made once, at module level. The wrapper takes the props of the component without
   * `styles`, forwards `ref`, keeps the statics and is named `withStyle(Card)`.
   */
  withStyle<K extends string>(sheet: {
    readonly [P in K]: NativeSheetEntry
  }): StyleWrapper<{ readonly [P in K]: NativeSheetEntry }>
  withStyle<K extends string>(
    sheet: SheetDefinition<Record<K, NativeStyleObject>, NativeSheetEntry> &
      ThemedEntries<K, 'resolve' | 'prepare'>
  ): StyleWrapper<{ [P in K]: NativeSheetEntry }>
  withStyle<S extends NativeSheetStyles>(
    sheet: SheetDefinition<S, NativeSheetEntry>
  ): StyleWrapper<{ [K in keyof S]: NativeSheetEntry }>
  /** The props that apply entries of a sheet: a style array. */
  apply(...entries: (NativeStyleObject | null | undefined | false)[]): {
    style: NativeStyleObject[]
  }
  /**
   * One style made once and passed around: native styles merged in order, the last key winning, each
   * turned into a native style as a sheet entry is (lengths in `px` and `rem` are numbers, web-only keys
   * are dropped); or, as a tag, the template read as CSS text and turned the same way. It returns the
   * native style, for `style`. A function is a `TypeError`: there are no props.
   */
  css: NativeCssFunction
  /** Gives the subtree below it its theme, merged over the theme above; it renders no element. */
  ThemeProvider<N extends string>(props: ThemeSetProviderProps<T, N>): ReactElement
  ThemeProvider(props: ThemeProviderProps<T>): ReactElement
  /** Renders its children: there is no wrapper to repeat, and a modal stays inside the tree, under the providers above it. It exists so that one source runs on both. */
  ThemeScope(props: ThemeScopeProps): ReactElement
  /** Always undefined: there are no classes on React Native. */
  useThemeClass(): string | undefined
  /** The context that holds the real theme of the nearest provider (merged over the ones above, lengths as numbers); undefined with no provider above. */
  ThemeContext: Context<NativeTheme<T> | undefined>
  /** The real theme values, for JavaScript that needs a number or a name: of the nearest provider, else the base theme, else an empty object. Lengths are numbers. */
  useTheme(): NativeTheme<T>
  /**
   * Wraps a component, a class component too, so that it renders with `theme` set to `useTheme()`, read
   * in the wrapper's render. The wrapper takes the props of the component without `theme`, forwards
   * `ref`, keeps the statics and is named `withTheme(Card)`.
   */
  withTheme<C extends ComponentType<PropsTaking<ComponentProps<C>, 'theme', NativeTheme<T>>>>(
    component: C
  ): WrappedComponent<C, 'theme'>
  /** Always '': there are no classes on React Native. */
  themeClass(theme: DeepPartial<T>, colorScheme?: ColorScheme): string
  /** A style key for "the nearest provider has this theme object" (compared by identity; `colorScheme` is not used here), or, for a name (letters, digits, underscores and hyphens), "the nearest provider with `themes` shows that name". */
  when(theme: DeepPartial<T> | string, colorScheme?: ColorScheme): ThemeKey
  /** A style key for "the nearest provider's `colorScheme` is this one"; with none above, the platform's color scheme. */
  whenScheme(scheme: SchemeName): SchemeKey
  /** The name of an animation, as on the web, so one source runs on both. It runs with the `animated` option; without it the `animation*` and `transition*` keys are dropped from a style. */
  keyframes(steps: KeyframesInput<T>, options?: KeyframesOptions): string
  /** A handle of global styles, as on the web; React Native has no global styles, and `Global` does nothing with it. */
  globalStyles(styles: GlobalStylesInput<T>): GlobalStyles<T>
  /** Renders nothing and does nothing: React Native has no global styles. It exists so that one source runs on both. */
  Global(props: GlobalProps<T>): ReactElement | null
}

/** `useStyleValue`: a number or a percentage in, the shared value and its setter out. */
export interface UseStyleValue {
  (initial: number): [NativeStyleValue<number>, NativeStyleValue<number>['set']]
  (initial: Percent): [NativeStyleValue<Percent>, NativeStyleValue<Percent>['set']]
}

/** The direction of a layout: what `DirectionContext` holds. */
export type NativeDirection = 'ltr' | 'rtl'

/** What a plugin is told about the render it works for. */
export interface NativePluginContext {
  /** The direction of the nearest `Direction` above the component; left to right where there is none. */
  readonly dir: NativeDirection
  /** Whether the platform swaps `left` and `right` of `textAlign` itself under rtl, as for a `Text`; false for a `TextInput` only. */
  readonly isAlignMirrored: boolean
}

/**
 * The binding's view of a plugin of the default style (`configure({ plugins })`): a plugin that has `native`
 * is run over each native style a styled component or `useStyle` resolves, and the binding knows nothing of
 * what it does. A plugin of the web (a `CachePlugin`) may carry it too, so that one object serves both.
 */
export interface NativePlugin {
  /** The name of the plugin: part of the stamp of the options that `configure` compares when it is called again. */
  readonly name: string
  /** The style for the context: the same object when it changes nothing. A plain function, run for each distinct style and context. */
  native?(style: NativeStyleObject, context: NativePluginContext): NativeStyleObject
}
