import type { Component, ComputedRef, FunctionalComponent, IntrinsicElementAttributes } from 'vue'
import type {
  BindingOptions,
  Cache,
  ColorScheme,
  ComponentSelector,
  CssArgument,
  Engine,
  GlobalInput,
  GlobalStyles,
  GlobalStyleObject,
  GlobalStylesInput,
  Interpolation as CoreInterpolation,
  InterpolationResult,
  Keyframes,
  KeyframesContent,
  KeyframesInput,
  KeyframesOptions,
  LivePercent,
  LiveValue,
  ObjectSheet,
  SerializedStyles,
  SheetEntry,
  SheetStyles,
  StaticTemplateValue,
  StyleInput,
  StylerOptions,
  TemplateValue,
  Theme as CoreTheme,
  ThemedEntries,
  ThemedEntry,
  ThemeInput,
  ThemeRefs,
  WebStyleObject,
} from '@umber-style/core'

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
  DeepPartialObject,
  Engine,
  GlobalStylesInput,
  KeyframesInput,
  KeyframesOptions,
  ObjectSheet,
  SheetStyles,
  StyleInput,
  StylerOptions,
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
  KeyframesBlock,
  KeyframesBlocks,
  KeyframesComposition,
  KeyframesContent,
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
  ThemeScriptOptions,
  WebNested,
  WebProperties,
  WebStyleObject,
} from '@umber-style/core'

/**
 * The theme of the default style of this binding: what `styled`, `useTheme`, `StyleSheet` and
 * `ThemeProvider` of the default style read. It extends the core's `Theme`, so an app gives it members
 * from either module: `declare module '@umber-style/vue' { interface Theme extends MyTheme {} }` for Vue
 * alone, or `declare module '@umber-style/core'` for a theme that every binding shares. The optional
 * member below only keeps it from being empty.
 */
export interface Theme extends CoreTheme {
  readonly _theme?: never
}

/**
 * A style in any form that `styled` takes: a style object, a `css()` result or a sheet entry, a function
 * of the attributes and the theme, nothing, or a list of them. The core's `Interpolation`, with this
 * binding's `Theme` unless another is given.
 */
export type Interpolation<
  Props = Record<string, unknown>,
  T = ThemeRefs<Theme>,
> = CoreInterpolation<Props, T>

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

/** The options of `createStyle`: the engine options of the core, or an engine to bind. */
export type StyleOptions<T = never> = BindingOptions<T>

/**
 * The options of `styled(tag, options)`: the label of the class, what reaches the element, a class name of
 * your own. `In` is the parameter of `mapProps`, which `styled(tag, options)` captures to check it against
 * the attributes of the component; where nothing is captured, `mapProps` takes any function of any props.
 */
export interface StyledOptions<In = never> extends StylerOptions {
  /** Whether an attribute is forwarded to the element rendered, a string tag or a component. Default: every attribute but `as`, `theme`, `class` and `style`, which the component handles itself; a component target is replaced by `as` only when this filter rejects `as`, and otherwise is given `as`, as in React. */
  shouldForwardProp?: (prop: string) => boolean
  /**
   * A class name of your own that the element always has, after the engine's classes: a stable name
   * that a parent's selector or a test can find. It is not a style and has no rule. A component that
   * wraps this one keeps it, and adds its own.
   */
  target?: string
  /**
   * Called once per render, before anything else in the component, with the props it received; what it
   * returns is the props the component uses from then on: for its function styles, `style`, `class`,
   * `as`, the filter and the element. It is pure and calls nothing that reads the component's context
   * (no `inject`, no composable): it runs in the render function, before the component's own calls.
   * It returns what it does not change, `ref` and `children` included. Annotate the parameter with
   * the component's props: the factory checks that the attributes of the component fit it. The result
   * is checked only where it is annotated with the props it gives. `styled(X)` keeps the `mapProps` of
   * `X` and runs its own first, then `X`'s.
   */
  mapProps?: (props: In) => object
}

/**
 * `StyledOptions` whose `shouldForwardProp` is a type guard. A Vue styled component takes any attribute
 * (`style` typed `StyleProp`), so it only types the guard; the attributes that are forwarded are the ones it names.
 */
export interface FilteringStyledOptions<
  Props = Record<string, unknown>,
  Forwarded extends keyof Props & string = keyof Props & string,
  In = never,
> extends StyledOptions<In> {
  /** Whether an attribute is forwarded to the element rendered, as a type guard over the names it forwards. */
  shouldForwardProp?: (prop: string) => prop is Forwarded
}

/** The props of a component or a tag: what its instances declare, or the attributes of an element. */
export type PropsOf<C> = C extends keyof IntrinsicElementAttributes
  ? IntrinsicElementAttributes[C]
  : C extends new (...args: never[]) => { $props: infer P }
    ? P
    : C extends FunctionalComponent<infer P>
      ? P
      : Record<string, unknown>

/** What a styled component keeps, so that styling it again flattens into one element. */
export interface StyledStatics {
  /** Every style of the component, the styles of the components it wraps first. */
  _styles: readonly StyleInput[]
  /** The tag or component that is finally rendered. */
  _tag: string | Component
  _shouldForwardProp?: (prop: string) => boolean
  /** The `target` classes of the component and of the components it wraps. */
  _target?: string
  /** The `mapProps` of the component and of the components it wraps, the component's own first. */
  _mapProps?: (props: never) => object
  /** The component as a selector: `.` and a class that every element of it has. Throws when it has none. */
  toString(): string
}

/**
 * What the `style` attribute of a styled component takes: sheet entries, handles of a sheet made from a
 * function of the theme (`sheet.card`) and plain style objects, in arrays, with falsy values dropped.
 * Nothing is rendered as a style attribute: all of it is merged, in order, into the one class of the
 * element, after its own styles and before `class`. A string is an error.
 */
export type StyleProp =
  | SheetEntry
  | ThemedEntry
  | WebStyleObject
  | false
  | null
  | undefined
  | readonly StyleProp[]

/**
 * What a `style` attribute that takes sheet entries only takes: an entry (of `StyleSheet.create`, or a
 * `css()` value), a handle of a sheet made from a function of the theme (`sheet.card`), `false`, `null`,
 * `undefined`, and lists of them, nested. A plain style object and a string are type errors. It is a
 * part of `StyleProp`.
 */
export type SheetStyleProp =
  | SheetEntry
  | ThemedEntry
  | false
  | null
  | undefined
  | readonly SheetStyleProp[]

/**
 * A component that `styled` made: it takes any attribute, with `style` typed `StyleProp`, and keeps its
 * styles for a component that wraps it.
 */
export type StyledComponent = FunctionalComponent<Record<string, unknown> & { style?: StyleProp }> &
  StyledStatics

/**
 * The attributes that a function style reads: any attribute, with the props `P` that the annotation of its
 * parameter names. `theme` is `unknown` there, so it is the theme of the style and an annotation of it is
 * checked against that. A mapped type over `keyof P`, so the compiler infers `P` from the annotation.
 */
type OwnStyleProps<P> = { [K in keyof P]: K extends 'theme' ? unknown : P[K] }

/** The attributes of a function style that reads the props `P`: any attribute, `P` over them. */
type StyleAttributes<P> = Record<string, unknown> & OwnStyleProps<P>

/**
 * What a template of the first template form takes between its strings: what `TemplateValue` takes, but no
 * styled component (a component selector), a function too, whose parameter would be inferred as the props
 * of the style; a template with one goes to the second form.
 */
type InferringTemplateValue<Props, T> =
  | Exclude<StaticTemplateValue, ComponentSelector | readonly unknown[]>
  | ((props: Props & { theme: T }) => TemplateValue<Props, T>)
  | readonly InferringTemplateValue<Props, T>[]

/**
 * What `styled(tag, options)` returns: it takes the styles and makes the component, or is used as a tag,
 * whose template is one style (a function of the attributes when an interpolation is a function). A function
 * style whose parameter is annotated reads the attributes it names with their types (`P`, inferred), and
 * `theme`, which the annotation must accept; the component still takes any attribute.
 */
export interface StyledFactory<T, In = unknown> {
  // Four forms, in this order. A function first: a function style whose parameters are annotated is
  // typed by the first form that sees it, and keeps its literal values only against a style. The
  // template, twice: first with the props of its functions inferred, then, for a template with a styled
  // component in it (a selector, not a style), with any attribute. Then the styles, last, so that a
  // mistake in a style object is reported against a style.
  <P extends object = object>(
    this: MapPropsFits<StyleAttributes<P>, In>,
    style: (props: StyleAttributes<P> & { theme: T }) => InterpolationResult,
    ...styles: Interpolation<StyleAttributes<P>, T>[]
  ): StyledComponent
  <P extends object = object>(
    this: MapPropsFits<StyleAttributes<P>, In>,
    template: TemplateStringsArray,
    ...values: InferringTemplateValue<StyleAttributes<P>, T>[]
  ): StyledComponent
  (
    this: MapPropsFits<Record<string, unknown>, In>,
    template: TemplateStringsArray,
    ...values: TemplateValue<Record<string, unknown>, T>[]
  ): StyledComponent
  <P extends object = object>(
    this: MapPropsFits<StyleAttributes<P>, In>,
    ...styles: Interpolation<StyleAttributes<P>, T>[]
  ): StyledComponent
}

/** The shorthand of each HTML and SVG tag: `styled.div(...styles)` is `styled('div')(...styles)`. */
export type StyledTags<T> = { readonly [K in keyof IntrinsicElementAttributes]: StyledFactory<T> }

/** `styled` over the theme `T`: a function of a tag or a component and its options, with the tag shorthands. */
export type Styled<T> = (<In = unknown>(
  tag: string | Component,
  options?: StyledOptions<In>
) => StyledFactory<T, In>) &
  StyledTags<T>

/** The type of `styled` itself, with the tag shorthands: `Styled` of this binding's `Theme` unless another is given. */
export type CreateStyled<T = ThemeRefs<Theme>> = Styled<T>

/** `css()`: one style made once and passed around, from styles or from a tagged template. */
export interface CssFunction {
  // The styles last, so that a mistake in a style object is reported against a style.
  (template: TemplateStringsArray, ...values: StaticTemplateValue[]): SerializedStyles
  (...styles: CssArgument[]): SerializedStyles
}

/** A set of named styles made from a function of the theme: it has no entries until `useStyle` resolves it. */
export interface Sheet<S extends SheetStyles> {
  /** The entries of the sheet for a theme view, which `useStyle` passes. */
  resolve(theme?: unknown): { [K in keyof S]: SheetEntry }
}

/** The props of `ThemeProvider`. */
export interface ThemeProviderProps<T> {
  /**
   * The theme, or the part of it that this subtree changes; or a function of the theme above (the base
   * theme, or an empty object, for the outermost provider) that returns it. It is merged over the theme above.
   */
  theme: ThemeInput<T>
  /** The color scheme of this subtree, which `whenScheme()` matches and the theme class carries. Default: none, the system preference. */
  colorScheme?: ColorScheme
  /** The element of the wrapper of a nested provider. Default 'div'. */
  as?: string
  /**
   * Renders no element, no class and no rule: the app puts `themeClass(theme)` on an ancestor, usually
   * `<html>`. Without it the outermost provider declares its theme on `:root`, and renders no element either.
   */
  isRoot?: boolean
}

/**
 * The props of a `ThemeProvider` that has several named themes: `themes` instead of `theme`. Names are
 * plain strings here: Vue components are not generic, so a name that is not one of `themes` is a `TypeError`
 * at run time rather than a type error.
 */
export interface ThemeSetProviderProps<T> {
  /** One theme for each name, each merged over the theme above as `theme` is. */
  themes: Record<string, ThemeInput<T>>
  /** The name shown while nothing else is chosen, or `'system'` to follow the system's colour scheme. The outermost provider may leave it out: `'system'` when `system` is given, else the first name. Required on a provider with a `switchKey`; a nested provider that follows the switch above takes its default when it has none. */
  defaultTheme?: string
  /**
   * The name to show, which controls the provider: it follows this prop, not the switch. Without it the
   * outermost provider is the switch of the page and a provider with a `switchKey` follows its own switch.
   */
  theme?: string
  /**
   * A nested provider only: a key, unique in the app, that makes this provider a switch of its own.
   * `useSwitchTheme(switchKey)` finds it by the key, which has nothing to do with the names.
   */
  switchKey?: string
  /** The color scheme of each name. By default `light` and `dark` (and the names `system` picks) have their own. */
  colorSchemes?: Record<string, ColorScheme>
  /** Turns on following the device: `true` for `light` and `dark`, or the two names. Left out, only `defaultTheme: 'system'` follows it, and a follower takes that of the switch above. */
  system?: boolean | { light: string; dark: string }
  /** The attribute of the element that holds the name. Default `data-theme`. */
  attribute?: `data-${string}`
  /** The `localStorage` key of the stored choice. Default `umber-theme`. */
  storageKey?: string
  /** The element of the wrapper of a nested provider. Default 'div'. */
  as?: string
  colorScheme?: never
  isRoot?: never
}

/** The theme set of a provider that was given `themes`: what `ThemeScript` takes, and the whole merged theme of each name. */
export interface ThemeSet<T> {
  names: readonly string[]
  defaultTheme: string
  attribute: string
  storageKey: string
  system: { light: string; dark: string } | undefined // the device's two names; undefined when not followed
  colorSchemes: Record<string, ColorScheme>
  themes: Record<string, T>
}

/** The props of `Global`. */
export interface GlobalProps<T> {
  /**
   * The global styles: a handle that `globalStyles` made, a style object, a function of the theme, or a
   * list of them, written in the order of the list. A function of the theme reads the nearest provider:
   * tokens are references, raw keys (`breakpoints`) are its real values.
   */
  styles: GlobalInput<T>
}

/**
 * A value of `useStyleValue` in Vue: the reference to its variable in a style (`${left}`, or an
 * operand of the helpers of tokens), with `value` in the shape of a ref: reading it gives the number,
 * setting it changes the declaration of the variable in place, with no render. `get()` reads it too.
 */
export interface StyleValueRef<V extends number | LivePercent = number> extends LiveValue<V> {
  /** What the value holds now; setting it changes what the variable declares. A value made from a percentage (`useStyleValue('10%')`) also takes `'40%'`, and a number keeps its unit. */
  value: V extends number ? number : number | V
}

/**
 * The theme of a style function on the web: `ThemeRefs<T>`, kept out of the inference of the style
 * function's own type arguments (the names of a sheet), which would otherwise walk the whole theme for
 * each call.
 */
type View<T> = NoInfer<ThemeRefs<T>>

/** What `createStyle` and `bindEngine` return: the Vue styling of one engine. */
export interface Style<T> {
  /**
   * A number that a style reads through a CSS variable of its own, for a value that changes often (a
   * slider): `const left = useStyleValue(0, '%')` in `setup`, `${left}` in a style, `left.value = 40` to
   * change it with no render. The number is written with `unit` after it, or as it is without one. Its
   * rule is on `:root`, in the theme layer, while the component is mounted; the reference falls back to
   * the first number, which a server render shows with no rule. A percentage as the first argument
   * (`useStyleValue('10%')`) gives the unit, and `get()` then returns the percentage as text.
   */
  useStyleValue(initial: number, unit?: string): StyleValueRef
  useStyleValue(initial: LivePercent): StyleValueRef<LivePercent>
  /**
   * The cache this style writes into at the component: the cache of the nearest `CacheProvider` above it,
   * else the cache of the style's engine. Call it in `setup`. For code that builds on the engine and has to
   * write where the styled components of the same tree write (the composables of `@umber-style/motion/vue`).
   */
  useCache(): Cache
  /** The engine every member writes through. */
  engine: Engine<T>
  /** The cache of the engine: its rules and sheet. */
  cache: Engine<T>['cache']
  /** Makes a styled component of a tag or a component; `styled.div` and the other tag shorthands too. */
  styled: Styled<View<T>>
  /** Makes sheets of named styles. */
  StyleSheet: {
    /** A sheet given as an object is its entries, usable at once, with no hook and no theme. */
    create<K extends string>(styles: ObjectSheet<K>): { readonly [P in K]: SheetEntry }
    /**
     * A sheet given as a function of the theme: `useStyle` resolves it against the theme, and each name
     * is a handle (`sheet.card`) that the `style` of a styled component resolves with its own theme.
     */
    create<K extends string>(
      styles: (theme: View<T>) => Record<K, WebStyleObject>
    ): Sheet<Record<K, WebStyleObject>> & ThemedEntries<K>
  }
  /** The entries of a sheet; an object sheet is its own entries and is returned as it is. */
  useStyle<K extends string>(sheet: { readonly [P in K]: SheetEntry }): {
    readonly [P in K]: SheetEntry
  }
  /** The entries of a sheet made from a function of the theme, resolved against the nearest provider. Call it in `setup`. */
  useStyle<K extends string>(
    sheet: Sheet<Record<K, WebStyleObject>> & ThemedEntries<K>
  ): { [P in K]: SheetEntry }
  useStyle<S extends SheetStyles>(sheet: Sheet<S>): { [K in keyof S]: SheetEntry }
  /** The attributes that apply entries of a sheet: a class. */
  apply(...entries: (SheetEntry | string | null | undefined | false)[]): { class?: string }
  /**
   * One style made once and passed around: style objects, `css()` results and sheet entries (lists too,
   * falsy values dropped) merged in order, the last winning; or, as a tag, the template read as CSS text.
   * It returns a sheet entry: its text is its class name, and it goes in the `style` attribute of a styled
   * component, in `apply`, in another `css()`, among the styles of `styled` and under a selector of
   * global styles. Equal styles give the same class. A function is a `TypeError`: there are no props.
   */
  css: CssFunction
  /** Gives its slot a theme, merged over the theme above: the outermost one on `:root`, a nested one on its wrapper. */
  ThemeProvider: Component<ThemeProviderProps<T> | ThemeSetProviderProps<T>>
  /**
   * Renders the wrapper of the nearest nested provider again (the same element and classes) around its
   * slot, for content that a teleport puts elsewhere in the document; under the outermost provider, or
   * none, the slot alone.
   */
  ThemeScope: Component
  /** The real theme values, merged over the providers above; reactive. With no provider, the base theme, or an empty object. Call it in `setup`. */
  useTheme(): ComputedRef<T>
  /** The class string of the wrapper of the nearest nested provider, reactive; undefined under the outermost provider, or none. Call it in `setup`. */
  useThemeClass(): ComputedRef<string | undefined>
  /** The class string of a theme (and a color scheme), for an element the app renders itself, such as `<html>`. */
  themeClass: Engine<T>['themeClass']
  /** A style key for "the nearest theme is this theme"; it needs `@scope`. */
  when: Engine<T>['when']
  /** A style key for "the nearest color scheme is this one": the nearest theme given that `colorScheme`, else the system preference. */
  whenScheme: Engine<T>['whenScheme']
  /**
   * Registers an animation and returns its name, `<label>-<hash>`, for `animation` or `animationName`.
   * It writes nothing and needs no engine, so a module can call it before `configure()`: the
   * `@keyframes` rule is written once, when a class that uses the name is first written.
   */
  keyframes(steps: (theme: View<T>) => KeyframesContent, options?: KeyframesOptions): Keyframes
  /** As a tag: the steps written as CSS text (`from { ... } to { ... }`); a function among the interpolations is called with `{ theme }`. */
  keyframes(template: TemplateStringsArray, ...values: TemplateValue<unknown, View<T>>[]): Keyframes
  /** The steps as an object, or a function of the theme. */
  keyframes(steps: KeyframesInput<View<T>>, options?: KeyframesOptions): Keyframes
  /** Makes global styles (selectors and at-rules as keys) and returns their handle, for `Global`. It writes nothing and needs no engine. */
  globalStyles(styles: (theme: View<T>) => GlobalStyleObject): GlobalStyles<View<T>>
  /** As a tag: the styles written as CSS text (`body { margin: 0; }`); a function among the interpolations is called with `{ theme }`. */
  globalStyles(
    template: TemplateStringsArray,
    ...values: TemplateValue<unknown, View<T>>[]
  ): GlobalStyles<View<T>>
  /** The styles as an object, or a function of the theme. */
  globalStyles(styles: GlobalStylesInput<View<T>>): GlobalStyles<View<T>>
  /**
   * Writes global styles into the `global` layer while it is mounted, and renders nothing. In the browser
   * the rules are removed when it unmounts, and replaced when its styles, or what they read of the theme,
   * change. On a server they are written for good, for `extractPageStyles`.
   */
  Global: Component<GlobalProps<View<T>>>
}
