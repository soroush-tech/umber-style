import type { Cache, ClassValue, HeldClass, GlobalRules, RootInsertOptions } from '../cache'
import type { DeepPartial, NestedKind, ThemeSetSettings, TokenOptions, Tokens } from '../theme'
import type {
  GlobalInput,
  KeyframesContent,
  KeyframesInput,
  KeyframesOptions,
  TemplateValue,
} from '../sheet'
import type { CachePlugin, SchemeKey, SchemeName, ThemeKey, WebStyleObject } from '../style'
import type {
  ColorScheme,
  EngineOptions,
  ObjectSheet,
  SheetEntries,
  StyleInput,
  StylerOptions,
  ThemedSheet,
} from '../types'

/** The options of a binding's `createStyle`: those of the engine, or an engine to share with other bindings. */
export interface BindingOptions<T> extends EngineOptions {
  /** When given, the engine options are not used. */
  engine?: Engine<T>
}

/** What `createStyler` makes for one styled component: its style list and the class names of a render. */
export interface Styler {
  /** The full style list, for a component that wraps this one. */
  styles: readonly StyleInput[]
  /** Whether a style is a function: only then the class depends on the props and the theme. */
  isDynamic: boolean
  /**
   * The class names for these props and what comes in after the styles (sheet entries, plain objects,
   * a className). With layers: the base class (the plain objects before the first function, made once)
   * and the props class (from the first function on, made for each render), both in the `components`
   * layer, base first; then, only when something comes in, one override class in the `overrides` layer
   * (all of it merged in order, the last winning; or, when it is exactly one sheet entry, the class of
   * that entry for the layer); foreign class names pass through. Without layers there is no order between
   * classes to rely on, so when something comes in all of it is merged into one class. Without
   * `hasBaseClass`: one class for the styles.
   */
  getClassName(
    props: Record<string, unknown>,
    extra?: ClassValue | readonly ClassValue[],
    theme?: unknown
  ): string
  /**
   * `getClassName` for an element that can count the classes it uses (a styled component in the
   * browser): when what comes in has a plain style object, the class it makes (the override class;
   * without layers, the one merged class) is made with `Cache.cssHeld`, and `hold` counts the element
   * that uses it. Otherwise it is `getClassName`, with no `hold`.
   */
  getHeldClass(
    props: Record<string, unknown>,
    extra?: ClassValue | readonly ClassValue[],
    theme?: unknown
  ): HeldClass
}

/** The variables of a theme as text, for a rule that is made elsewhere (the browser part of a provider of the server build). */
export interface ThemeText {
  /** Every variable the theme declares, with its real value: `--name:value;` for each. */
  readonly declarations: string
  /** The `@property` rules of the registered variables among them, or ''. */
  readonly properties: string
  /** The names of the variables, in the order of `declarations`. */
  readonly names: readonly string[]
}

/** An engine of one theme shape over one cache: theme classes, classes from styles, sheets, animations and global styles. */
export interface Engine<T> {
  /** The cache that every rule of the engine is written to. */
  cache: Cache
  /** Whether a base theme is known: it is given by `setTheme`, or adopted from the first `themeClass` or provider (`adoptTheme`). */
  readonly hasTheme: boolean
  /** The base theme, the real values, or undefined while there is none: the shape of the tokens and of the root rule, given or adopted. */
  readonly baseTheme: T | undefined
  /**
   * The base theme that was given on purpose: by `createEngine(theme)` or `setTheme` (what `createStyle(theme)`
   * and `configure({ theme })` of a binding call), never one adopted from a provider or a `themeClass`.
   * What a binding gives as the theme where no provider is above; undefined while none was given.
   */
  readonly givenTheme: T | undefined
  /** The view of the base theme: its shape, with a var(--name) reference for each token. Throws while there is no theme. */
  readonly refs: T
  /** The token options of the engine, with the prefix of its cache: what names the variables of a theme and decides which values are tokens. */
  readonly tokenOptions: Readonly<TokenOptions>
  /**
   * The view of `realTheme`: each token is a var(--name) reference, every other part (breakpoints,
   * functions, other objects) is taken from `realTheme`. Made once for each theme object; a view that is
   * the same as a recent one (themes that differ only in the values of their variables) is that one, so
   * that a component that reads the view does not render again when only variables change.
   */
  createThemeView(realTheme: T): T
  /** Gives the engine its base theme, on purpose: it is `baseTheme` and `givenTheme`. The same object again does nothing; another one replaces the base. */
  setTheme(theme: T): void
  /**
   * Makes `theme` the base theme when the engine has none, for the shape of its tokens and its root rule,
   * without giving it (`givenTheme` stays as it is): what the first provider does. Does nothing when there is one.
   */
  adoptTheme(theme: T): void
  /** `css` of the cache: one class in the `components` layer for style objects, sheet entries and class names. */
  css: Cache['css']
  /**
   * The classes of a theme, made once for each theme object and color scheme: the theme class (the
   * variables), the boundary marker `<prefix>-boundary`, and for a `light` or `dark` color scheme the
   * marker `<prefix>-scheme-light` or `-dark`. Put the whole string where a class goes. With no base
   * theme yet, this theme becomes it.
   */
  themeClass(theme: DeepPartial<T>, colorScheme?: ColorScheme): string
  /** The theme class alone, `<prefix>-theme-<hash>`: the id that rules and style elements are keyed by. Makes the theme class as `themeClass` does. */
  themeId(theme: DeepPartial<T>, colorScheme?: ColorScheme): string
  /** The theme classes already made for this theme object (one for each color scheme it was asked with), without making any. */
  findThemeIds(theme: DeepPartial<T>): string[]
  /**
   * Declares the variables of `theme` (a whole theme, the real values) on `:root`, in the theme layer,
   * and returns the id of that rule, `<prefix>-root-<hash>`; with a `colorScheme` the rule sets it too.
   * The engine has one root theme: a call with another theme replaces the rule (see `Cache.insertRoot`).
   * With `options.isRendered` (a render declares it, as the outermost provider of a server render does) the
   * theme is part of the pages that render it only (see `RootInsertOptions`).
   * Made once for each theme object and color scheme. With no base theme yet, this theme becomes it.
   */
  declareRoot(theme: T, colorScheme?: ColorScheme, options?: RootInsertOptions): string
  /**
   * Declares a theme set as the root theme: `themes` is a whole theme for each name of `settings`. One id
   * for the whole set, `<prefix>-root-<hash>`, written as one rule in the theme layer: the default theme on
   * `:where(:root)`, each name under the attribute of `settings`, and for `'system'` the dark choice under
   * `prefers-color-scheme` (see `createRootSetBlocks`). Replaces the root theme like `declareRoot`.
   */
  declareRootSet(
    settings: ThemeSetSettings,
    themes: Readonly<Record<string, T>>,
    options?: RootInsertOptions
  ): string
  /**
   * Registers the class of the theme set of a nested provider and returns its class string: `themes` is
   * what the provider changes for each name when it follows the page, or the whole merged theme of each
   * name when it has a switch, with the whole themes that the provider above can show as `inherited` (see
   * `createNestedSetBlocks`).
   */
  declareThemeSet(
    settings: ThemeSetSettings,
    themes: Readonly<Record<string, T>>,
    kind: NestedKind,
    inherited?: readonly T[]
  ): string
  /**
   * The variables of `theme` (a whole theme or a partial one) as text, with the `@property` rules of the
   * registered ones: what a theme class or the root rule of that theme declares, every variable, used or
   * not. Nothing is written, and the engine's base theme stays as it is. Made once for each theme object.
   * With no base theme the variables are the same (they depend on the token options only), and the
   * `@property` rules are made from `theme` itself; that text is not kept.
   */
  readThemeText(theme: DeepPartial<T>): ThemeText
  /** A style key for "the nearest theme is this theme": `{ [when(dark)]: { border: ... } }`. Needs `@scope` (see `hasScope`). */
  when(theme: DeepPartial<T>, colorScheme?: ColorScheme): ThemeKey
  /**
   * A style key for "the nearest switch shows the theme named `name`": the name that the attribute of a
   * provider with `themes` holds, on `<html>` or on the element of a nested provider that has a switch.
   * Throws a `TypeError` for a name that is not letters, digits, underscores and hyphens.
   */
  when(name: string): ThemeKey
  /**
   * A style key for "the nearest color scheme is this one": the nearest theme given that `colorScheme`,
   * else, in a page whose provider has `themes`, the nearest attribute that names a theme of that scheme,
   * else the system preference (or the scheme of the default theme, when the page has no attribute yet).
   */
  whenScheme(scheme: SchemeName): SchemeKey
  /**
   * Tells the cache the theme set of the page (the outermost provider's): the attribute, the color scheme
   * of each name, what the page shows with no attribute. `declareRootSet` does it; a provider that does not
   * declare the set through the engine (the server components build) calls it.
   */
  registerThemeSet(settings: ThemeSetSettings): void
  /** The class of a wrapper that a provider renders: it only has display: contents. Inserted once. It is not part of a theme class, which is also put on <html>. */
  scopeClass(): string
  /**
   * Registers an animation and returns its name at once, before there is a theme too (see `keyframes`).
   * Its `@keyframes` rule is written once, outside every layer, when a class that uses the name in
   * `animation` or `animation-name` is first inserted; steps given as a function of the theme are then
   * resolved against `refs`.
   */
  keyframes(steps: (theme: T) => KeyframesContent, options?: KeyframesOptions): string
  /** As a tag: the steps written as CSS text; a function among the interpolations is called with `{ theme }`. */
  keyframes(template: TemplateStringsArray, ...values: TemplateValue<unknown, T>[]): string
  keyframes(steps: KeyframesInput<T>, options?: KeyframesOptions): string
  /** Writes the `@keyframes` rule of `name` now, for a use the engine cannot see in a class (a name under another key, CSS of the app's own, the Web Animations API). Throws a `TypeError` for a name that `keyframes` did not return. */
  insertKeyframes(name: string): void
  /**
   * The rules of global styles (a handle, an object, a function of the theme, or a list of them), one set
   * for each, in the order of the list; nothing is written. A function is called with `theme` (the theme
   * view of the nearest provider) when given, else with `refs`: tokens are references either way, and
   * keys that hold real values (raw keys, the `inline` mode) come from that theme.
   */
  resolveGlobal(input: GlobalInput<T>, theme?: T): GlobalRules[]
  /**
   * Writes global styles into the `global` layer, as `resolveGlobal` resolves them, in the order of the
   * list (the cascade order), and returns the function that releases them: the rules of a set are written
   * once and removed when the last insertion of them is released (see `Cache.insertGlobal`).
   */
  insertGlobal(input: GlobalInput<T>, theme?: T): () => void
  /**
   * A sheet of named styles. Given a function of the theme it is a sheet that is resolved against a
   * theme (`resolve`, which `useStyle` calls). Given an object it is the entries themselves, usable at
   * once: no theme is read, so it works before there is one. Entries are made on first access and a
   * class's rule is written when the entry is first used, in the layer of how it is used.
   */
  createSheet<K extends string>(styles: ObjectSheet<K>): SheetEntries<K>
  createSheet<K extends string>(styles: (theme: T) => Record<K, WebStyleObject>): ThemedSheet<K, T>
  /**
   * `theme` as a function of app code that is given it sees it, for the function named `label`: with the
   * development checks a wrapper that throws on a write at any level (and warns about a read with a token
   * reference as the key), the same wrapper for the same object and label; without them `theme` itself.
   * What a binding gives the function of a theme provider.
   */
  guardTheme<V extends object>(theme: V, label: string): V
  /** The logic that every web `styled` shares: the label, the style list, function styles and the class memo. */
  createStyler(
    options: StylerOptions,
    styles: readonly StyleInput[],
    inherited?: readonly StyleInput[]
  ): Styler
  /**
   * The engine of the same theme over `cache`: this engine for its own cache, else one made on first
   * call and kept while the cache lives. It has the token options of this engine; its prefix is that of
   * `cache`, for classes and variables alike, and the other options of a cache are those `cache` was made
   * with. The engines share one base theme: `setTheme` of either is the base of both. What a cache
   * provider gives a subtree.
   */
  withCache(cache: Cache): Engine<T>
  /**
   * Entries of this engine's cache for `entries` (an object sheet, or what a themed sheet resolved to):
   * each key is `cache.adoptEntry` of the entry, made on first read; one record for each record given.
   */
  adoptSheet<K extends string>(entries: SheetEntries<K>): SheetEntries<K>
}

/** What the engines of one theme share: the base theme, and the engine of each cache. */
export interface EngineFamily<T> {
  theme: T | undefined
  /** The base theme as it was given on purpose (`setTheme`), not adopted from the first theme seen. */
  givenTheme: T | undefined
  engines: WeakMap<Cache, Engine<T>>
  /** The tokens last made for each prefix, with the theme and the options they were made from (see `readFamilyTokens`). */
  tokens: Map<string, FamilyTokens<T>>
  /** The first theme object seen with the contents of a theme (`createThemeMemo`): what a root rule and a view are kept by. */
  findSameTheme: <V extends object>(theme: V) => V
  /** The plugins of the caches of the family (`configure({ plugins })`): none but for the default style. */
  plugins: readonly CachePlugin[]
}

/** The tokens of one theme object for one set of token options. */
export interface FamilyTokens<T> {
  theme: T
  options: TokenOptions
  tokens: Tokens<T>
}

/** The wrapper of a nested theme provider: its element and its class string, which a `ThemeScope` repeats. */
export interface ThemeScopeValue {
  /** The element of the wrapper. */
  readonly as: string
  /** The classes of the wrapper: its theme class and markers. */
  readonly className: string
  /** The attributes of the wrapper besides its class: the name of the theme of a provider that stays on one name. */
  readonly attributes?: Readonly<Record<string, string>>
}

/** The options of `useMediaQuery`, the same on every platform. */
export interface MediaQueryOptions {
  /** The answer where it cannot be known yet: a server render, or the first render of a hydration, or a window that is not there. Default false. */
  defaultMatches?: boolean
}
