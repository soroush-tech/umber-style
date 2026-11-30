import { createWarner, isDevelopment, warnRenamedOption } from './devChecks'
import { readAsIsKeys, toLegacyKeys } from './tokenOptions'
import { hashString } from './hash'
import { createLazyRecord } from './lazyRecord'
import { createCache, type Cache, type ClassValue, type GlobalRules, type HeldClass } from './cache'
import { isSheetEntry } from './sheetEntry'
import { rejectThemedEntries } from './themedEntry'
import { readGlobalInput, type GlobalInput } from './globalStyles'
import {
  createSchemeKey,
  createThemeClassName,
  createThemeKey,
  type SchemeKey,
  type SchemeName,
  type ThemeKey,
} from './scope'
import {
  keyframes,
  type KeyframesInput,
  type KeyframesOptions,
  type KeyframesSteps,
} from './keyframes'
import { joinLabels } from './serialize'
import { readSharedState } from './sharedState'
import { callCheckedStyle, createStyleArgument, isStyleFunction, splitLeading } from './styleBase'
import { createReferenceGuard } from './referenceKeys'
import { isSameView } from './sameView'
import { createThemeMemo } from './sameTheme'
import { MODES_KEY, isModeName, readThemeModes } from './tokenMode'
import { createThemeClass, declareRootTheme, toDeclarationText } from './theme'
import {
  createTokens,
  findMissingPaths,
  type DeepPartial,
  type KeywordReport,
  type MarkReport,
  type TokenOptions,
  type Tokens,
} from './tokens'
import type { TemplateValue } from './styleTypes'
import type { WebStyleObject } from './webStyle'
import type {
  ColorScheme,
  EngineOptions,
  ObjectSheet,
  SheetEntries,
  StyleFunction,
  StyleInput,
  StylerOptions,
  StyleResult,
  Theme,
  ThemedSheet,
} from './types'

/** Whether `sheet` is a sheet made from a function of the theme, which `resolve` turns into entries; an object sheet is its entries, none of which is a function. */
export function isThemedSheet(sheet: object): sheet is ThemedSheet<string, unknown> {
  return typeof (sheet as { resolve?: unknown }).resolve === 'function'
}

/** How many recent views a new view is compared with. */
const RECENT_VIEWS = 8

/** What is thrown when something needs the shape of the theme before any theme is known. */
export const NO_THEME_MESSAGE =
  'There is no theme yet: render a ThemeProvider with the full theme first, or call setTheme (or configure({ theme })) before a function style, a sheet or useTheme is used.'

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
   * Made once for each theme object and color scheme. With no base theme yet, this theme becomes it.
   */
  declareRoot(theme: T, colorScheme?: ColorScheme): string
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
  /** A style key for "the nearest color scheme is this one": the nearest theme given that `colorScheme`, else the system preference. */
  whenScheme(scheme: SchemeName): SchemeKey
  /** The class of a wrapper that a provider renders: it only has display: contents. Inserted once. It is not part of a theme class, which is also put on <html>. */
  scopeClass(): string
  /**
   * Registers an animation and returns its name at once, before there is a theme too (see `keyframes`).
   * Its `@keyframes` rule is written once, outside every layer, when a class that uses the name in
   * `animation` or `animation-name` is first inserted; steps given as a function of the theme are then
   * resolved against `refs`.
   */
  keyframes(steps: (theme: T) => KeyframesSteps, options?: KeyframesOptions): string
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
interface EngineFamily<T> {
  theme: T | undefined
  /** The base theme as it was given on purpose (`setTheme`), not adopted from the first theme seen. */
  givenTheme: T | undefined
  engines: WeakMap<Cache, Engine<T>>
  /** The tokens last made for each prefix, with the theme and the options they were made from (see `readFamilyTokens`). */
  tokens: Map<string, FamilyTokens<T>>
  /** The first theme object seen with the contents of a theme (`createThemeMemo`): what a root rule and a view are kept by. */
  findSameTheme: <V extends object>(theme: V) => V
}

/** The tokens of one theme object for one set of token options. */
interface FamilyTokens<T> {
  theme: T
  options: TokenOptions
  tokens: Tokens<T>
}

/** Whether two sets of token options are the same objects, as the engines of one family pass them on. */
function isSameTokenOptions(first: TokenOptions, second: TokenOptions): boolean {
  return (
    first.prefix === second.prefix &&
    readAsIsKeys(first) === readAsIsKeys(second) &&
    first.lengthKeys === second.lengthKeys &&
    first.modes === second.modes &&
    first.registered === second.registered
  )
}

/**
 * The tokens of `theme` with `options`, made once for each theme object and prefix and shared by the
 * engines of the family: the engine of a fresh cache (a cache provider's, made for one render) reads
 * the base theme of the family again, and the tokens of the same object with the same options are the
 * same. A theme object is not changed after it is used (the engine reads each once, `themeId`).
 */
function readFamilyTokens<T extends object>(
  family: EngineFamily<T>,
  theme: T,
  options: TokenOptions,
  reports: { keyword: KeywordReport | undefined; mark: MarkReport | undefined }
): Tokens<T> {
  // The engine always gives its prefix.
  const key = options.prefix as string
  const made = family.tokens.get(key)
  if (made?.theme === theme && isSameTokenOptions(made.options, options)) return made.tokens
  const tokens = createTokens(theme, options, reports.keyword, reports.mark)
  family.tokens.set(key, { theme, options, tokens })
  return tokens
}

/** `text` in kebab-case: ButtonBase gives button-base. */
function toKebabCase(text: string): string {
  return text.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

/** Whether `value`, given to a styled component from outside, is a plain style object: not a sheet entry, not a class name. */
function isPlainStyle(value: ClassValue): boolean {
  return typeof value === 'object' && value !== null && !isSheetEntry(value)
}

/** The `{ label }` styles that `createStyler` puts before the styles of each component: a wrapper finds the labels of the components it wraps among their styles, also those of a component made by another copy of the core. */
const labelStyles = readSharedState('core.label-styles@1', () => new WeakSet<object>())

/** What the development guard of the theme names a function of a sheet and of global styles by. */
const SHEET_LABEL = 'StyleSheet'
const GLOBAL_LABEL = 'Global'

/** The label of a styled component: `label` as it is, else `name-slot`, or '' with neither. */
function createLabel({ name, slot = 'root', label }: StylerOptions): string {
  if (label) return label
  return name ? `${toKebabCase(name)}-${toKebabCase(slot)}` : ''
}

/** The messages already warned about by `checkStyleResult`: each is warned about once. */
const warnedResults = new Set<string>()

/** `value` as a warning shows it: a string quoted, a function by its kind. */
function describeValue(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value)
  return typeof value === 'function' ? 'a function' : String(value)
}

/**
 * Warns, once for each message, about each part of `result` (what a style function of the component
 * labelled `label` returned, lists walked) that is not a style: a string, a number, `true`, a function.
 * An object, `null`, `undefined` and `false` are styles or nothing. Returns `result` with each number,
 * `true` and function in place of `undefined` (a list keeps its length): the cache leaves them out
 * too, and so is not asked to warn about them again. A string stays: the cache takes it as a class name.
 */
function checkStyleResult(prefix: string, label: string, result: unknown): StyleResult {
  if (Array.isArray(result)) return result.map((item) => checkStyleResult(prefix, label, item))
  if (result === undefined || result === null || result === false || typeof result === 'object') {
    return result as StyleResult
  }
  const owner = label ? ` of "${label}"` : ''
  const message = `[${prefix}] A style function${owner} returned ${describeValue(result)}, which is not a style: return a style object, a css() value, a list of them, null, undefined or false.`
  if (!warnedResults.has(message)) {
    warnedResults.add(message)
    console.warn(message)
  }
  return typeof result === 'string' ? (result as unknown as StyleResult) : undefined
}

/**
 * The engine options that only a cache holds (how classes are named and where and how rules are stored):
 * with a `cache` given, that cache's decide, and these are ignored.
 */
const CACHE_OPTIONS = [
  'suffix',
  'hasLabels',
  'hasLayers',
  'hasPruning',
  'hasScope',
  'hasStyleMemo',
  'speedy',
  'nonce',
] as const

/** Warns, once for each message, about the options of `CACHE_OPTIONS` given to an engine that was given a cache too. */
function warnIgnoredOptions(options: EngineOptions, warn: (key: string, message: string) => void) {
  const ignored = CACHE_OPTIONS.filter((name) => options[name] !== undefined)
  if (ignored.length === 0) return
  const message = `The engine was given a cache and the options ${ignored.join(', ')}, which the cache decides: they are ignored. Give them to createCache, or leave out the cache.`
  warn(message, message)
}

/** Warns, once for each message, about each path of `modes`, `registered` and `alwaysDeclare` that `theme` does not have. */
function warnMissingPaths(
  theme: object,
  options: Pick<EngineOptions, 'modes' | 'registered'> & { alwaysDeclare: readonly string[] },
  warn: (key: string, message: string) => void
): void {
  const given: [string, Iterable<string>][] = [
    ['modes', Object.keys(options.modes ?? {})],
    ['registered', Object.keys(options.registered ?? {})],
    ['alwaysDeclare', options.alwaysDeclare],
  ]
  for (const [option, paths] of given) {
    for (const path of findMissingPaths(theme, paths)) {
      const message = `The ${option} path "${path}" matches no key of the theme, so it does nothing: check it against the theme.`
      warn(message, message)
    }
  }
}

/** Warns, once for each message, about each entry of the `$modes` of `theme` that names no key of it or is no mode: it does nothing. */
function warnThemeModes(theme: object, warn: (key: string, message: string) => void): void {
  const modes = readThemeModes(theme)
  if (modes === undefined) return
  const paths = Object.keys(modes)
  for (const path of paths.filter((one) => !isModeName(modes[one]))) {
    const message = `The ${MODES_KEY} entry "${path}" is ${JSON.stringify(modes[path])}, which is no mode (variable, fallback, val or asIs), so it is ignored.`
    warn(message, message)
  }
  // The root, the empty path, is always in the theme.
  for (const path of findMissingPaths(theme, paths.filter(Boolean))) {
    const message = `The ${MODES_KEY} path "${path}" matches no key of the theme, so it does nothing: check it against the theme.`
    warn(message, message)
  }
}

/** A short text for the token options of an engine, or '' when it has none of its own: they are part of what the server and the browser must agree on. */
function createTokenSignature(values: readonly unknown[]): string {
  const isDefault = values.every(
    (value) => value === undefined || (Array.isArray(value) && value.length === 0)
  )
  return isDefault ? '' : hashString(JSON.stringify(values))
}

/**
 * The cache of an engine with the prefix `prefix`: over a cache it was given, that cache with the options
 * that describe how the engine's styles are written (`withStyleOptions`); else one made from `options`.
 */
function selectCache(options: EngineOptions, prefix: string): Cache {
  const { cache: given, hasColorFallbacks, hasValueRepair, hasVendorPrefixes } = options
  if (given) return given.withStyleOptions({ hasColorFallbacks, hasValueRepair, hasVendorPrefixes })
  const { lengthKeys, modes, registered, alwaysDeclare = [] } = options
  const asIsKeys = readAsIsKeys(options)
  return createCache({
    prefix,
    suffix: options.suffix,
    hasLabels: options.hasLabels,
    hasLayers: options.hasLayers,
    hasPruning: options.hasPruning,
    hasColorFallbacks,
    hasValueRepair,
    hasVendorPrefixes,
    hasScope: options.hasScope,
    hasBaseClass: options.hasBaseClass,
    hasDevChecks: options.hasDevChecks,
    hasStyleMemo: options.hasStyleMemo,
    speedy: options.speedy,
    nonce: options.nonce,
    tokenSignature: createTokenSignature([asIsKeys, lengthKeys, modes, registered, alwaysDeclare]),
  })
}

/**
 * The development checks of an engine over `cache`: whether they are on (the option, else those of the
 * cache, or a development build), the warner, what wraps the theme that a function of app code gets
 * (with the checks, it warns about a read with a token reference as the key and throws on a write at any
 * level; without them it is the theme itself, and no wrapper is made), and what is told about a
 * declaration that global styles leave out.
 * With the checks, the options that only a cache takes (`CACHE_OPTIONS`), given together with a `cache`,
 * are warned about at once.
 */
function createEngineChecks(
  options: EngineOptions,
  cache: Cache,
  readTokens: () => { refs: unknown }
) {
  const isChecked = options.hasDevChecks ?? (cache.hasDevChecks || isDevelopment())
  const warn = createWarner(cache.prefix)
  if (!isChecked) {
    return { isChecked, warn, guardView: (view: object) => view, reportGlobal: undefined }
  }
  if (options.cache) warnIgnoredOptions(options, warn)
  return {
    isChecked,
    warn,
    guardView: createReferenceGuard(cache.prefix, () => readTokens().refs, warn),
    reportGlobal: (message: string) => warn(message, message),
  }
}

/** Makes an engine that has no theme yet: it takes one from `setTheme`, or from the first `themeClass`. It needs no framework. */
export function createLazyEngine<T extends object = Theme>(options: EngineOptions = {}): Engine<T> {
  return createFamilyEngine(options, {
    theme: undefined,
    givenTheme: undefined,
    engines: new WeakMap(),
    tokens: new Map(),
    findSameTheme: createThemeMemo(),
  })
}

/** Makes an engine of `family`: its cache is the one in `options` or a new one; its base theme is the family's. */
function createFamilyEngine<T extends object>(
  options: EngineOptions,
  family: EngineFamily<T>
): Engine<T> {
  const { cache: given, hasColorFallbacks, hasBaseClass, hasDevChecks, hasValueRepair } = options
  const { hasVendorPrefixes } = options
  const { alwaysDeclare = [] } = options
  const { lengthKeys, modes, registered, prefix: optionPrefix } = options
  const asIsKeys = readAsIsKeys(options)
  if (given && optionPrefix !== undefined && optionPrefix !== given.prefix) {
    throw new TypeError(
      `the engine options give the prefix "${optionPrefix}", which differs from the prefix "${given.prefix}" of the given cache; variables and classes would use two prefixes. Leave out \`prefix\`, or give the same one.`
    )
  }
  const prefix = given?.prefix ?? optionPrefix ?? 'css'
  warnRenamedOption(prefix, options)
  const cache = selectCache(options, prefix)
  const { isChecked, warn, guardView, reportGlobal } = createEngineChecks(options, cache, () =>
    readTokens()
  )
  // A token whose value is a CSS-wide keyword is told about with the checks, once for each path.
  const reportKeyword: KeywordReport | undefined = isChecked
    ? (path, keyword, name) => {
        const message = `The token "${path}" is the CSS-wide keyword ${keyword}, which a variable takes as itself (${name}: ${keyword} would make var(${name}) the value of ${name} on the parent), so it is written as itself and gets no variable: the mode variable or fallback that $modes or modes gave it does nothing. Leave the mode out, or use val.`
        warn(`keyword:${path}`, message)
      }
    : undefined
  // A mark in a theme that `defineTheme` has not turned into `$modes` is ignored: with the checks, it is told about.
  const reportMark: MarkReport | undefined = isChecked
    ? (path, mode) => {
        const where = path === '' ? 'the theme' : `"${path}"`
        const message = `${where} is marked ${mode} (a mark of val(), asIs(), fallback() or variable()), but the theme did not go through defineTheme, so the mark is ignored. Call defineTheme on the theme, or give the path its mode in $modes.`
        warn(`mark:${path}`, message)
      }
    : undefined
  // Whether a component's list is split into a base class and a props class: the engine's option, else the cache's.
  const isBaseSplit = hasBaseClass ?? cache.hasBaseClass
  const tokenOptions: TokenOptions = {
    prefix,
    ...toLegacyKeys(asIsKeys),
    lengthKeys,
    modes,
    registered,
  }
  // The base theme is the family's; the tokens are this engine's (its prefix), made from the base theme
  // they were last made from, and made again when the family has another one.
  let tokensTheme: T | undefined
  let tokens: Tokens<T> | undefined
  // Counts the base themes, so that a sheet made from a function is made again for a new one.
  let version = 0

  /** Makes the tokens of the base theme of the family, when they were made from another one or not yet. */
  const sync = (): void => {
    const theme = family.theme
    if (theme === tokensTheme) return
    tokensTheme = theme
    tokens = readFamilyTokens(family, theme as T, tokenOptions, {
      keyword: reportKeyword,
      mark: reportMark,
    })
    if (isChecked && theme) {
      warnMissingPaths(theme, { modes, registered, alwaysDeclare }, warn)
      warnThemeModes(theme, warn)
    }
    views = new WeakMap()
    recentViews = []
    // A registered variable gets its @property rule when a rule first uses it.
    cache.registerProperties(tokens.registrations)
    // Value repair reads the unit of a token from its declared value.
    const made = tokens
    cache.registerValues(() => made.declare(theme as DeepPartial<T>))
    // Variables that code outside the engine reads are always declared.
    cache.markUsed(tokens.findNames(alwaysDeclare))
    version++
  }

  const readTokens = (): Tokens<T> => {
    sync()
    if (!tokens) throw new Error(NO_THEME_MESSAGE)
    return tokens
  }
  // Steps written as a function of the theme are resolved against the references when a rule is written;
  // with the checks the function gets them guarded, under the name of the animation.
  cache.setKeyframesTheme(
    isChecked
      ? (name) => guardView(readTokens().refs as object, `keyframes ${name}`)
      : () => readTokens().refs
  )

  const setTheme = (theme: T) => {
    family.theme = theme
    family.givenTheme = theme
    sync()
  }

  const adoptTheme = (theme: T) => {
    if (family.theme !== undefined) return
    family.theme = theme
    sync()
  }

  // A view keeps the base value as the fallback of a reference token, so a new base makes new views.
  let views = new WeakMap<object, T>()
  // The last views made that differ from each other, newest first, for a new theme object to reuse.
  let recentViews: T[] = []
  /** The view of `realTheme` made now: a recent view that is the same, else the new one, which becomes recent. */
  const makeView = (realTheme: T): T => {
    const made = (
      tokens ?? createTokens(realTheme, tokenOptions, reportKeyword, reportMark)
    ).createView(realTheme)
    const same = recentViews.find((recent) => isSameView(recent, made))
    if (same !== undefined) return same
    recentViews = [made, ...recentViews].slice(0, RECENT_VIEWS)
    return made
  }
  const createThemeView = (realTheme: T): T => {
    sync()
    let view = views.get(realTheme)
    if (view === undefined) {
      // A theme of the same contents as one seen has its view, while that view is still recent: the one
      // that making the view again would find.
      const known = views.get(family.findSameTheme(realTheme))
      if (isChecked) warnThemeModes(realTheme, warn)
      view = known !== undefined && recentViews.includes(known) ? known : makeView(realTheme)
      views.set(realTheme, view)
    }
    return view
  }

  // A theme object is read once per color scheme: a theme object is not changed after it is used.
  const themeClasses = new WeakMap<object, Map<string, string>>()
  const themeId = (partial: DeepPartial<T>, colorScheme?: ColorScheme) => {
    adoptTheme(partial as T)
    const key = colorScheme ?? ''
    const known = themeClasses.get(partial) ?? new Map<string, string>()
    themeClasses.set(partial, known)
    let className = known.get(key)
    if (className === undefined) {
      className = createThemeClass(cache, readTokens().declare(partial), { colorScheme })
      known.set(key, className)
    }
    return className
  }
  // The root rule of a theme object is worked out once per color scheme, like a theme class.
  const roots = new WeakMap<object, Map<string, [string, Record<string, string>]>>()
  const declareRoot = (theme: T, colorScheme?: ColorScheme) => {
    adoptTheme(theme)
    const key = colorScheme ?? ''
    let known = roots.get(theme)
    if (known === undefined) {
      // A theme of the same contents as one seen shares its root rules: the same declarations, the same id.
      const same = family.findSameTheme(theme)
      known = roots.get(same) ?? new Map<string, [string, Record<string, string>]>()
      roots.set(same, known)
      roots.set(theme, known)
    }
    let made = known.get(key)
    if (made === undefined) {
      const declarations = readTokens().declare(theme as DeepPartial<T>)
      made = [declareRootTheme(cache, declarations, { colorScheme }), declarations]
      known.set(key, made)
    }
    const [id, declarations] = made
    cache.insertRoot(id, declarations, colorScheme)
    return id
  }
  const themeTexts = new WeakMap<object, ThemeText>()
  const readThemeText = (partial: DeepPartial<T>): ThemeText => {
    sync()
    let text = themeTexts.get(partial)
    if (text === undefined) {
      // The declarations need the token options only: with no base theme, the tokens of `partial` give them.
      const { declare, registrations } =
        tokens ?? createTokens(partial as T, tokenOptions, reportKeyword, reportMark)
      const declarations = declare(partial)
      const names = Object.keys(declarations)
      text = {
        declarations: toDeclarationText(Object.entries(declarations)),
        properties: names.map((name) => registrations[name] ?? '').join(''),
        names,
      }
      if (tokens) themeTexts.set(partial, text)
    }
    return text
  }
  const findThemeIds = (partial: DeepPartial<T>) => [...(themeClasses.get(partial)?.values() ?? [])]
  const themeClass = (partial: DeepPartial<T>, colorScheme?: ColorScheme) =>
    createThemeClassName(cache.prefix, themeId(partial, colorScheme), colorScheme)
  const when = (partial: DeepPartial<T>, colorScheme?: ColorScheme) =>
    createThemeKey(themeId(partial, colorScheme))

  const scopeName = `${cache.prefix}-scope`
  const scopeClass = () => {
    cache.insertOnce(scopeName, [`.${scopeName}{display:contents;}`], 'theme')
    return scopeName
  }

  const guardTheme = <V extends object>(theme: V, label: string): V => guardView(theme, label) as V

  /** The entries of `source`, each made on first access; nothing is written until an entry is used. */
  const createEntries = <K extends string>(source: Record<K, WebStyleObject>): SheetEntries<K> =>
    createLazyRecord(Object.keys(source) as K[], (key) => cache.createEntry(source[key]))

  const createThemedSheet = <K extends string>(
    styles: (theme: T) => Record<K, WebStyleObject>
  ): ThemedSheet<K, T> => {
    // The entries against the base theme are made again for a new base; those against a view are made once.
    let baseEntries: SheetEntries<K> | undefined
    let madeAt = 0
    const viewEntries = new WeakMap<object, SheetEntries<K>>()
    return {
      resolve(theme?: T) {
        if (theme !== undefined) {
          let entries = viewEntries.get(theme)
          if (entries === undefined) {
            entries = createEntries(styles(guardTheme(theme, SHEET_LABEL)))
            viewEntries.set(theme, entries)
          }
          return entries
        }
        // Reading the tokens first makes them again for a new base theme, which counts a new version.
        const { refs } = readTokens()
        if (baseEntries === undefined || madeAt !== version) {
          baseEntries = createEntries(styles(guardTheme(refs, SHEET_LABEL)))
          madeAt = version
        }
        return baseEntries
      },
    }
  }

  function createSheet<K extends string>(styles: ObjectSheet<K>): SheetEntries<K>
  function createSheet<K extends string>(
    styles: (theme: T) => Record<K, WebStyleObject>
  ): ThemedSheet<K, T>
  function createSheet<K extends string>(
    styles: ObjectSheet<K> | ((theme: T) => Record<K, WebStyleObject>)
  ) {
    return typeof styles === 'function' ? createThemedSheet(styles) : createEntries(styles)
  }

  const createStyler = (
    stylerOptions: StylerOptions,
    styles: readonly StyleInput[],
    inherited: readonly StyleInput[] = []
  ): Styler => {
    // A handle of a sheet made from a function of the theme has no theme among the styles of a component.
    rejectThemedEntries(styles, 'styled()')
    const label = createLabel(stylerOptions)
    const ownLabel = label ? [{ label }] : []
    for (const style of ownLabel) labelStyles.add(style)
    const list = [...inherited, ...ownLabel, ...styles]
    // The labels of the components of the chain, inner first: every class of the styles carries them all.
    const labels = list.filter((style) => labelStyles.has(style as object)) as { label: string }[]
    const fullLabel = labels.reduce((joined, style) => joinLabels(joined, style.label), '')
    const hasFunction = list.some(isStyleFunction)
    // What a function returns is checked with the development checks (the option, else those of the
    // cache, or a development build); a list needs no work of its own here, because the cache reads lists
    // in order.
    const isResultChecked = hasFunction && isChecked
    // With the checks, what a write into the frozen argument of a style function is thrown again with.
    const ownerName = label ? ` of "${label}"` : ''
    const owner = isChecked ? `[${cache.prefix}] A style function${ownerName}` : ''
    const resolveStyle = (
      style: StyleFunction<unknown, Record<string, unknown>>,
      argument: Record<string, unknown>
    ): StyleResult => {
      if (!isChecked) return style(argument as never)
      return checkStyleResult(
        cache.prefix,
        label,
        callCheckedStyle(style, argument as never, owner)
      )
    }
    /**
     * The results of `source` for one render: a function is called with the one argument of the render,
     * made when the first function is met (frozen with the checks), so every function of the element gets
     * the same object and no other render ever does.
     */
    const resolveAll = (
      source: readonly StyleInput[],
      props: Record<string, unknown>,
      theme: unknown
    ): StyleResult[] => {
      let argument: Record<string, unknown> | undefined
      return source.map((style) => {
        if (typeof style !== 'function') return style
        argument ??= createStyleArgument(
          props,
          guardView((theme ?? readTokens().refs) as object, label),
          isChecked
        )
        return resolveStyle(style as StyleFunction<unknown, Record<string, unknown>>, argument)
      })
    }

    /**
     * The base class (written first), the classes in front of the props class (the base, after the class
     * of a wrapped component that has no function, where the base stands in for it), and the styles that
     * make the props class, which is made for each render.
     */
    interface Plan {
      baseClass: string
      leading: string
      propsStyles: readonly StyleInput[]
    }

    // Without `hasBaseClass`, or without any function, the split does not depend on the theme: the whole
    // list is the base when it has no function, and the props part when it has one.
    let fixed: Plan | undefined
    const getFixed = (): Plan => {
      if (fixed) return fixed
      const baseClass = hasFunction ? '' : cache.css(...(list as WebStyleObject[]))
      fixed = { baseClass, leading: baseClass, propsStyles: hasFunction ? list : [] }
      return fixed
    }

    // A wrapped component with no function has one class, which is its selector (`${Inner}`).
    const isInheritedStatic = !inherited.some(isStyleFunction)
    /**
     * The base class and what goes in front of the props class, for the base `base`. It carries the
     * labels of the whole chain, also when it is made of the wrapped component's styles alone. When the
     * wrapped component has no function and this one has a label of its own, the base is the wrapped
     * component's class under more labels; that class, which the element carried before, stays in
     * front, so that the wrapped component as a selector still matches the element.
     */
    const createBase = (base: StyleResult[]): Pick<Plan, 'baseClass' | 'leading'> => {
      if (!base.some(Boolean)) return { baseClass: '', leading: '' }
      const styles = base as WebStyleObject[]
      const baseClass = cache.css(...styles, ...labels)
      if (!label || base.length > inherited.length || !isInheritedStatic) {
        return { baseClass, leading: baseClass }
      }
      const before = cache.css(...styles)
      return { baseClass, leading: before === baseClass ? baseClass : `${before} ${baseClass}` }
    }

    // With functions, where the props part starts depends on the theme view, because a function that
    // reads only the theme is part of the base, and what it reads from the theme may differ per view.
    // A view is worked out once, with the props of the first call: a function that read no prop then
    // takes the same path for every later call with that view.
    const plans = new WeakMap<object, Plan>()
    const makePlan = (props: Record<string, unknown>, view: object): Plan => {
      const split = splitLeading(list, props, guardView(view, label), isChecked ? owner : undefined)
      const { propsFrom } = split
      const base = isResultChecked
        ? (checkStyleResult(cache.prefix, label, split.base) as StyleResult[])
        : split.base
      const hasProps = propsFrom < list.length
      return {
        ...createBase(base),
        propsStyles: hasProps ? [...labels, ...list.slice(propsFrom)] : [],
      }
    }
    const getPlan = (props: Record<string, unknown>, theme: unknown): Plan => {
      if (!isBaseSplit || !hasFunction) return getFixed()
      const view = (theme ?? readTokens().refs) as object
      let plan = plans.get(view)
      if (plan === undefined) {
        plan = makePlan(props, view)
        plans.set(view, plan)
      }
      return plan
    }

    /** The classes of the styles: the base, then the props class that is made after it. */
    const getOwn = (plan: Plan, props: Record<string, unknown>, theme: unknown) => {
      const { baseClass, leading, propsStyles } = plan
      if (propsStyles.length === 0) return leading
      const resolved = resolveAll(propsStyles, props, theme)
      const second = cache.cssWith({ after: baseClass }, ...resolved)
      return [leading, second].filter(Boolean).join(' ')
    }

    /** Without layers there is no override class and no order between classes to rely on: what comes in is merged with all of the styles, into the one class. */
    const getMerged = (
      props: Record<string, unknown>,
      theme: unknown,
      extras: readonly ClassValue[]
    ) => cache.css(...resolveAll(list, props, theme), ...extras)

    const getClassName: Styler['getClassName'] = (props, extra, theme) => {
      const extras = Array.isArray(extra) ? extra : [extra]
      const hasExtras = extras.some(Boolean)
      if (hasExtras && !cache.hasLayers) return getMerged(props, theme, extras)
      const own = getOwn(getPlan(props, theme), props, theme)
      if (!hasExtras) return own
      // The override class takes the labels of the component, so that it can be told from the others,
      // and an engine class given in `className` adds its own after them; one sheet entry given alone is
      // used as it is.
      const overrides = cache.cssWith(
        { layer: 'overrides', label: fullLabel || undefined },
        ...extras
      )
      return [own, overrides].filter(Boolean).join(' ')
    }

    return {
      styles: list,
      isDynamic: hasFunction,
      getClassName,
      getHeldClass(props, extra, theme) {
        const extras: readonly ClassValue[] = Array.isArray(extra) ? extra : [extra]
        if (!extras.some(isPlainStyle)) {
          return { className: getClassName(props, extras, theme), hold: undefined }
        }
        if (!cache.hasLayers) return cache.cssHeld({}, ...resolveAll(list, props, theme), ...extras)
        const own = getOwn(getPlan(props, theme), props, theme)
        const overrides = cache.cssHeld(
          { layer: 'overrides', label: fullLabel || undefined },
          ...extras
        )
        return {
          className: [own, overrides.className].filter(Boolean).join(' '),
          hold: overrides.hold,
        }
      },
    }
  }

  const resolveGlobal = (input: GlobalInput<T>, theme?: T): GlobalRules[] => {
    const readTheme = () => guardTheme(theme ?? readTokens().refs, GLOBAL_LABEL)
    return readGlobalInput<T>(input, readTheme, reportGlobal).map(cache.compileGlobal)
  }

  const insertGlobal = (input: GlobalInput<T>, theme?: T): (() => void) => {
    // Rules inserted directly are for the app: they are part of every page.
    const releases = resolveGlobal(input, theme).map((set) => cache.insertGlobal(set))
    return () => {
      for (const release of releases) release()
    }
  }

  // The record of this cache's entries for each record of entries given.
  const adoptedSheets = new WeakMap<object, SheetEntries<string>>()
  const adoptSheet = <K extends string>(entries: SheetEntries<K>): SheetEntries<K> => {
    let adopted = adoptedSheets.get(entries)
    if (adopted === undefined) {
      adopted = createLazyRecord(Object.keys(entries), (key) => cache.adoptEntry(entries[key as K]))
      adoptedSheets.set(entries, adopted)
    }
    return adopted as SheetEntries<K>
  }

  const engine: Engine<T> = {
    cache,
    css: cache.css,
    resolveGlobal,
    insertGlobal,
    get hasTheme() {
      return family.theme !== undefined
    },
    get baseTheme() {
      return family.theme
    },
    get givenTheme() {
      return family.givenTheme
    },
    get refs() {
      return readTokens().refs
    },
    tokenOptions,
    scopeClass,
    keyframes,
    insertKeyframes: cache.insertKeyframes,
    setTheme,
    adoptTheme,
    createThemeView,
    themeClass,
    themeId,
    findThemeIds,
    declareRoot,
    readThemeText,
    when,
    whenScheme: createSchemeKey,
    createSheet,
    guardTheme,
    createStyler,
    // The engine of another cache keeps the options of the style (the token options, how its styles are
    // written, its checks); its prefix and everything the cache holds are that cache's.
    withCache: (other) =>
      family.engines.get(other) ??
      createFamilyEngine(
        {
          ...toLegacyKeys(asIsKeys),
          lengthKeys,
          modes,
          registered,
          alwaysDeclare: options.alwaysDeclare,
          hasColorFallbacks,
          hasValueRepair,
          hasVendorPrefixes,
          hasBaseClass,
          hasDevChecks,
          cache: other,
        },
        family
      ),
    adoptSheet,
  }
  family.engines.set(given ?? cache, engine)
  return engine
}

/** Makes the engine of one theme shape: a cache, the theme as variables, and what the bindings build on. It needs no framework. */
export function createEngine<T extends object>(theme: T, options: EngineOptions = {}): Engine<T> {
  const engine = createLazyEngine<T>(options)
  engine.setTheme(theme)
  return engine
}
