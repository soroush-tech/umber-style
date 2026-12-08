import type {
  ComponentProps,
  ComponentPropsWithRef,
  ComponentType,
  Context,
  ElementType,
  FunctionComponent,
  ReactElement,
} from 'react'
import type {
  Cache,
  ColorScheme,
  DeepPartial,
  Engine,
  GlobalStyleObject,
  GlobalStyles,
  GlobalStylesInput,
  Keyframes,
  KeyframesContent,
  KeyframesInput,
  KeyframesOptions,
  LivePercent,
  LiveValue,
  ObjectSheet,
  PropsTaking,
  SchemeKey,
  SchemeName,
  SheetEntry,
  SheetStyles,
  TemplateValue,
  ThemeRefs,
  ThemedEntries,
  ThemeKey,
  WebStyleObject,
  WrapperOwnStatics,
} from '@umber-style/core'
import type {
  GlobalProps,
  ThemeProviderProps,
  ThemeSetProviderProps,
  ThemeScopeProps,
  WebThemeProviderProps,
  WebThemeSetProviderProps,
} from './themeTypes'
import type { CssFunction, SheetDefinition, Styled } from './styledTypes'

/**
 * A component that `withTheme` or `withStyle` made from the component `C`: it takes the props of `C` and
 * its `ref` (the instance of a class component), without `Name` (`theme` or `styles`), which it gives
 * itself, and it has the statics of `C` that are not React's.
 */
export type WrappedComponent<C extends ElementType, Name extends string> = FunctionComponent<
  Omit<ComponentPropsWithRef<C>, Name>
> &
  Omit<C, WrapperOwnStatics>

/**
 * What `withStyle(sheet)` returns: it wraps a component whose `styles` prop takes `Styles`, the entries
 * that `useStyle(sheet)` returns.
 */
export type StyleWrapper<Styles> = <
  C extends ComponentType<PropsTaking<ComponentProps<C>, 'styles', Styles>>,
>(
  component: C
) => WrappedComponent<C, 'styles'>

/**
 * The theme of a style function on the web: `ThemeRefs<T>`, kept out of the inference of the style
 * function's own type arguments (the names of a sheet, the props), which would otherwise walk the whole
 * theme for each call.
 */
type View<T> = NoInfer<ThemeRefs<T>>

/**
 * What every platform's styling has, with `E` the entry of a sheet (a class name on the web, a style
 * object on React Native): the exports of the binding of the same names.
 */
export interface Style<T, E> {
  /** Makes a styled component from a tag or a component and its styles. */
  styled: Styled<View<T>>
  /** Makes sheets: named styles, from an object or from a function of the theme. */
  StyleSheet: {
    /** A sheet given as an object is its entries, usable at once, with no hook and no theme. */
    create<K extends string>(styles: ObjectSheet<K>): { readonly [P in K]: E }
    /**
     * A sheet given as a function of the theme: `useStyle` resolves it against the theme, and each name
     * is a handle (`sheet.card`) that the `style` of a styled component resolves with its own theme.
     */
    create<K extends string>(
      styles: (theme: View<T>) => Record<K, WebStyleObject>
    ): SheetDefinition<Record<K, WebStyleObject>, E> & ThemedEntries<K>
  }
  /** The entries of a sheet; an object sheet is its own entries and is returned as it is. */
  useStyle<K extends string>(sheet: { readonly [P in K]: E }): { readonly [P in K]: E }
  useStyle<K extends string>(
    sheet: SheetDefinition<Record<K, WebStyleObject>, E> & ThemedEntries<K>
  ): { [P in K]: E }
  useStyle<S extends SheetStyles>(sheet: SheetDefinition<S, E>): { [K in keyof S]: E }
  /**
   * Wraps a component, a class component too, so that it renders with `styles` set to `useStyle(sheet)`,
   * read in the wrapper's render: `withStyle(sheet)(Card)`. The sheet is made once, at module level. The
   * wrapper takes the props of the component without `styles`, forwards `ref`, keeps the statics and is
   * named `withStyle(Card)`.
   */
  withStyle<K extends string>(sheet: { readonly [P in K]: E }): StyleWrapper<{
    readonly [P in K]: E
  }>
  withStyle<K extends string>(
    sheet: SheetDefinition<Record<K, WebStyleObject>, E> & ThemedEntries<K>
  ): StyleWrapper<{ [P in K]: E }>
  withStyle<S extends SheetStyles>(
    sheet: SheetDefinition<S, E>
  ): StyleWrapper<{ [K in keyof S]: E }>
  /** Gives the subtree below it its theme, merged over the theme above. */
  ThemeProvider<N extends string>(props: ThemeSetProviderProps<T, N>): ReactElement
  ThemeProvider(props: ThemeProviderProps<T>): ReactElement
  /**
   * The real theme values, for JavaScript that needs a number or a name. In a client component: of the
   * nearest provider, else the base theme, else an empty object. In a server component (the server
   * components build): the base theme, the same in every render, else an empty object.
   */
  useTheme(): T
  /**
   * Wraps a component, a class component too, so that it renders with `theme` set to `useTheme()`, read
   * in the wrapper's render: the nearest provider in a client component, the base theme in a server
   * component. The wrapper takes the props of the component without `theme`, forwards `ref`, keeps the
   * statics and is named `withTheme(Card)`.
   */
  withTheme<C extends ComponentType<PropsTaking<ComponentProps<C>, 'theme', T>>>(
    component: C
  ): WrappedComponent<C, 'theme'>
  /** The class that declares the variables of `theme`; '' on React Native. */
  themeClass(theme: DeepPartial<T>, colorScheme?: ColorScheme): string
  /** A style key for "the nearest theme is this theme": `{ [when(dark)]: { border: ... } }`. On the web it needs `@scope`; on React Native it matches the theme object of the nearest provider. */
  when(theme: DeepPartial<T>, colorScheme?: ColorScheme): ThemeKey
  /** A style key for "the nearest switch shows the theme named `name`": the name of a provider with `themes`, in the attribute of `<html>` or of a nested provider with a `switchKey`. On React Native it matches the name that the nearest provider shows. */
  when(name: string): ThemeKey
  /** A style key for "the nearest color scheme is this one": the nearest provider given that `colorScheme`, else the system preference. */
  whenScheme(scheme: SchemeName): SchemeKey
  /**
   * Registers an animation and returns its name, `<label>-<hash>`, for `animation` or `animationName`.
   * It writes nothing and needs no engine, so a module can call it before `configure()`: the
   * `@keyframes` rule is written once, when a class that uses the name is first written. On React Native
   * it only returns the name.
   */
  keyframes(steps: (theme: View<T>) => KeyframesContent, options?: KeyframesOptions): Keyframes
  /** As a tag: the steps written as CSS text (`from { ... } to { ... }`); a function among the interpolations is called with `{ theme }`. */
  keyframes(template: TemplateStringsArray, ...values: TemplateValue<unknown, View<T>>[]): Keyframes
  keyframes(steps: KeyframesInput<View<T>>, options?: KeyframesOptions): Keyframes
  /** Makes global styles (selectors and at-rules as keys) and returns their handle, for `Global`. It writes nothing and needs no engine. */
  globalStyles(styles: (theme: View<T>) => GlobalStyleObject): GlobalStyles<View<T>>
  /** As a tag: the styles written as CSS text (`body { margin: 0; }`); a function among the interpolations is called with `{ theme }`. */
  globalStyles(
    template: TemplateStringsArray,
    ...values: TemplateValue<unknown, View<T>>[]
  ): GlobalStyles<View<T>>
  globalStyles(styles: GlobalStylesInput<View<T>>): GlobalStyles<View<T>>
  /**
   * Writes global styles into the `global` layer while it is rendered, and renders nothing of its own.
   * In the browser the rules are removed when it unmounts, and replaced when its styles, or what they
   * read of the theme, change. On a server they are written for good, and sent as style elements where
   * the build sends them. Nothing on React Native.
   */
  Global(props: GlobalProps<View<T>>): ReactElement | null
}

/**
 * The styling for server components. `useTheme` is a plain function there, not a hook: it returns the base
 * theme. There is no context, and so no `ThemeContext`, `ThemeScope` or `useThemeClass`.
 */
export interface ServerStyle<T> extends Omit<
  WebStyle<T>,
  'useTheme' | 'ThemeContext' | 'ThemeScope' | 'useThemeClass'
> {
  /**
   * The base theme: the one given to `createStyle(theme)` or `configure({ theme })`, the same in every
   * render, whatever providers render; never the theme of a provider. With none, an empty object, and a
   * warning in development. A component that needs the nearest provider's values is a client component.
   */
  useTheme(): T
  /** Another name of `useTheme` in this build. */
  readTheme(): T
}

/**
 * What the setter of a value `V` takes: a number (which keeps the unit of the value), and, for a value
 * made from a percentage, a percentage as text too.
 */
type StyleValueNext<V extends number | LivePercent> = V extends number ? number : number | V

/**
 * The setter of `useStyleValue`: a new number, or a function of the value before. For a value made from
 * a percentage (`useStyleValue('10%')`) it also takes a percentage as text, which must keep the unit `%`.
 */
export type StyleValueSetter<V extends number | LivePercent = number> = (
  next: StyleValueNext<V> | ((previous: V) => StyleValueNext<V>)
) => void

/** `useStyleValue`: a number (with a unit) or a percentage in, the value and its setter out. */
export interface StyleValueHook {
  (initial: number, unit?: string): [LiveValue, StyleValueSetter]
  (initial: LivePercent): [LiveValue<LivePercent>, StyleValueSetter<LivePercent>]
}

/** The styling of the client build of the web binding: what `createStyle` returns, and the default style. */
export interface WebStyle<T> extends Omit<Style<T, SheetEntry>, 'ThemeProvider' | 'apply'> {
  /**
   * A number that a style reads through a CSS variable of its own, and its setter, as the state hook of React gives a
   * state: `const [left, setLeft] = useStyleValue(0, '%')`. In a style the value is the reference to the
   * variable (`${left}`, or an operand of `add`, `multiply` and the other helpers), so the class does
   * not change when the number does; `setLeft(next)` changes the declaration of the variable in place,
   * and renders nothing. `left.get()` is the number now. The number is written with `unit` after it,
   * or as it is without one. Its rule is on `:root`, in the theme layer, while the component is mounted;
   * the reference falls back to the first number, which a server render shows with no rule. In the
   * server components build the setter does nothing (a warning in development).
   *
   * `useStyleValue('10%')` is the form that both platforms have: the unit is read from the percentage,
   * `get()` returns it as text, and the setter takes `'40%'` or a number, which keeps the unit. The
   * value goes straight into a style, `{ left }`, as `${left}` does.
   */
  useStyleValue: StyleValueHook
  /**
   * The cache that this style writes into at the component: the cache of the nearest `CacheProvider`
   * above it, else the cache of the style's engine. For code that builds on the engine and has to write
   * where the styled components of the same tree write (the hooks of `@umber-style/motion/react`). In the
   * server components build it is a plain function that returns the engine's cache: there is no context.
   */
  useCache(): Cache
  /** The props that apply sheet entries (or class names) to a plain element: a class name. */
  apply(...entries: (SheetEntry | string | null | undefined | false)[]): { className?: string }
  /**
   * One style made once and passed around: style objects, `css()` results and sheet entries (lists too,
   * falsy values dropped) merged in order, the last winning; or, as a tag, the template read as CSS text.
   * It returns a sheet entry: its text is its class name, and it goes in the `style` prop of a styled
   * component, in `apply`, in another `css()`, among the styles of `styled` and under a selector of
   * global styles. Equal styles give the same class. A function is a `TypeError`: there are no props.
   */
  css: CssFunction
  /** Gives the subtree below it its theme: the outermost one declares it on `:root`, a nested one renders a wrapper with its theme class. */
  ThemeProvider<N extends string>(props: WebThemeSetProviderProps<T, N>): ReactElement
  ThemeProvider(props: WebThemeProviderProps<T>): ReactElement
  /**
   * Renders the wrapper of the nearest nested provider again (the same element and classes) around its
   * children, for content that a portal puts elsewhere in the document; under the outermost provider, or
   * none, its children alone.
   */
  ThemeScope(props: ThemeScopeProps): ReactElement
  /** The class string of the wrapper of the nearest nested provider, for an element of your own; undefined under the outermost provider, or none. */
  useThemeClass(): string | undefined
  /** The context that holds the real theme of the nearest provider (merged over the ones above); undefined with no provider above. */
  ThemeContext: Context<T | undefined>
  /** The engine that writes the rules of this style. */
  engine: Engine<T>
  /** The cache of the engine, which holds the rules. */
  cache: Cache
}
