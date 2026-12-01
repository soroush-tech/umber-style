import { warnRenamedOption } from '../dev'
import {
  createThemeMemo,
  createTokens,
  createThemeClass,
  declareRootTheme,
  type DeepPartial,
  isSameView,
  type KeywordReport,
  type MarkReport,
  readAsIsKeys,
  type TokenOptions,
  type Tokens,
  toDeclarationText,
  toLegacyKeys,
} from '../theme'
import { hashString } from '../text'
import { createLazyRecord } from './lazyRecord'
import { type Cache, createPluginCache, type GlobalRules, withPlugins } from '../cache'
import { type GlobalInput, keyframes, readGlobalInput } from '../sheet'
import {
  type CachePlugin,
  createSchemeKey,
  createThemeClassName,
  createThemeKey,
  type WebStyleObject,
} from '../style'
import type {
  ColorScheme,
  EngineOptions,
  ObjectSheet,
  SheetEntries,
  Theme,
  ThemedSheet,
} from '../types'
import { createEngineChecks, warnMissingPaths, warnThemeModes } from './engineChecks'
import { createStylerFactory } from './engineStyler'
import type { Engine, EngineFamily, ThemeText } from './engineTypes'

/** Whether `sheet` is a sheet made from a function of the theme, which `resolve` turns into entries; an object sheet is its entries, none of which is a function. */
export function isThemedSheet(sheet: object): sheet is ThemedSheet<string, unknown> {
  return typeof (sheet as { resolve?: unknown }).resolve === 'function'
}

/** How many recent views a new view is compared with. */
const RECENT_VIEWS = 8

/** What is thrown when something needs the shape of the theme before any theme is known. */
export const NO_THEME_MESSAGE =
  'There is no theme yet: render a ThemeProvider with the full theme first, or call setTheme (or configure({ theme })) before a function style, a sheet or useTheme is used.'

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

/** What the development guard of the theme names a function of a sheet and of global styles by. */
const SHEET_LABEL = 'StyleSheet'

const GLOBAL_LABEL = 'Global'

/** A short text for the token options of an engine, or '' when it has none of its own: they are part of what the server and the browser must agree on. */
function createTokenSignature(values: readonly unknown[]): string {
  const isDefault = values.every(
    (value) => value === undefined || (Array.isArray(value) && value.length === 0)
  )
  return isDefault ? '' : hashString(JSON.stringify(values))
}

/**
 * The cache of an engine with the prefix `prefix`: over a cache it was given, that cache with the options
 * that describe how the engine's styles are written (`withStyleOptions`), and the plugins of its family;
 * else one made from `options`, with those plugins.
 */
function selectCache(
  options: EngineOptions,
  prefix: string,
  plugins: readonly CachePlugin[]
): Cache {
  const { cache: given, hasColorFallbacks, hasValueRepair, hasVendorPrefixes } = options
  if (given) {
    const styleOptions = { hasColorFallbacks, hasValueRepair, hasVendorPrefixes }
    return plugins.length > 0
      ? withPlugins(given, styleOptions, plugins)
      : given.withStyleOptions(styleOptions)
  }
  const { lengthKeys, modes, registered, alwaysDeclare = [] } = options
  const asIsKeys = readAsIsKeys(options)
  return createPluginCache(
    {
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
      tokenSignature: createTokenSignature([
        asIsKeys,
        lengthKeys,
        modes,
        registered,
        alwaysDeclare,
      ]),
    },
    plugins
  )
}

/** Makes an engine that has no theme yet: it takes one from `setTheme`, or from the first `themeClass`. It needs no framework. */
export function createLazyEngine<T extends object = Theme>(options: EngineOptions = {}): Engine<T> {
  return createPluginEngine(options, [])
}

/**
 * `createLazyEngine` whose caches (the one it makes, and those it works over) write each declaration
 * through `plugins`: the engine of the default style, configured with them. Not a public option.
 */
export function createPluginEngine<T extends object = Theme>(
  options: EngineOptions,
  plugins: readonly CachePlugin[]
): Engine<T> {
  return createFamilyEngine(options, {
    theme: undefined,
    givenTheme: undefined,
    engines: new WeakMap(),
    tokens: new Map(),
    findSameTheme: createThemeMemo(),
    plugins,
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
  const cache = selectCache(options, prefix, family.plugins)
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

  const createStyler = createStylerFactory({ cache, isChecked, isBaseSplit, guardView, readTokens })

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
