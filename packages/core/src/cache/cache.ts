import type {
  Cache,
  CacheOptions,
  ClassLayer,
  ClassOptions,
  ClassValue,
  GlobalInsertOptions,
  GlobalRules,
  Sheet,
  StyleOptions,
} from '../cacheTypes'
import {
  createDevChecker,
  createUnreadReporter,
  createWarner,
  isDevelopment,
  warnRenamedOption,
} from '../dev'
import { readSharedState } from '../state'
import {
  createKeyframesRules,
  type GlobalStyleObject,
  type SheetEntry,
  readKeyframesHandlers,
  toAnimationValues,
} from '../sheet'
import {
  type CachePlugin,
  type CompileContext,
  readLabel,
  readPluginConditions,
  type Scoping,
  type StyleObject,
  type ThemeSetScope,
  type WebStyleObject,
} from '../style'
import { isNameCode } from '../text'
import { adoptPage, readPage, readStampDifference } from './adoptPage'
import { joinPageCheck, registerCache } from './cacheRegistry'
import { type CacheState, type MergeMemo, RULE_LAYERS, type WrittenAs } from './cacheState'
import { createContentMemo } from './contentMemo'
import { createExtractor } from './extractPage'
import { createFingerprint } from './fingerprint'
import { createClassMaker } from './makeClass'
import { createRefusedCache } from './refusedCache'
import { createOwnSheet } from './sheets'
import { createRuleWriter } from './writeRules'

const PREFIX_PATTERN = /^[a-z][a-z0-9-]*$/

/**
 * Throws a TypeError for a suffix with a character that a class name cannot hold as it is: the selector of
 * a rule is written with no escape, so `.a-1:x` would match no element of the class `a-1:x`.
 */
function assertSuffix(suffix: string): void {
  if (![...suffix].every((character) => isNameCode(character.codePointAt(0) as number))) {
    throw new TypeError(
      `Invalid cache suffix "${suffix}": use letters, digits, hyphens, underscores and characters outside ASCII.`
    )
  }
}

/**
 * What asks for the development check of `page`: the check that every cache of `prefix` writing into
 * `page` shares, for a cache whose sheet is a style element of `page`; else a check of its own.
 */
function createCheckLater(
  prefix: string,
  page: Document,
  sheet: Sheet,
  readClassLabel: (className: string) => string
): (rules?: readonly string[]) => void {
  return sheet.document === page
    ? joinPageCheck(prefix, page, readClassLabel)
    : createDevChecker(prefix, undefined, page, readClassLabel)
}

/** `process` where there is one, as `../dev/devChecks.ts` declares it. */
declare const process: { env: { NODE_ENV?: string } }

/** No plugin: the cache that `createCache` makes. */
const NO_PLUGINS: readonly CachePlugin[] = []

/** What makes a view of a cache made here with other style options and plugins (`withPlugins`). */
type MakeView = (options: StyleOptions, plugins: readonly CachePlugin[]) => Cache

/**
 * The view makers of the caches of the program, in the state that every copy of the core shares: a cache
 * made by one copy is configured with plugins by another (a bundle that holds its own copy of the engine
 * asks for the plugins of `configure`), and a table of one copy alone would not know it. Read when it is
 * used, not when the module loads.
 */
function readPluginViews(): WeakMap<Cache, MakeView> {
  return readSharedState('core.plugin-views@1', () => new WeakMap<Cache, MakeView>())
}

/** The caches already warned about, once each, for plugins that nothing could apply to them. */
const unviewable = new WeakSet<Cache>()

/**
 * `cache` with other style options (`Cache.withStyleOptions`) and with `plugins`, which every declaration
 * it compiles goes through: how the engine of the default style, configured with plugins, works over a
 * cache it is given or that a provider gives. A cache that no copy of the core made gets the style
 * options alone, and in development a warning, once, that its plugins are not applied.
 */
export function withPlugins(
  cache: Cache,
  options: StyleOptions,
  plugins: readonly CachePlugin[]
): Cache {
  const make = readPluginViews().get(cache)
  if (make !== undefined) return make(options, plugins)
  // What `isDevelopment()` reads is written out in front of it, so that a bundler that writes in
  // production for `process.env.NODE_ENV` drops the branch and its text (see `../dev/devChecks.md`).
  if (
    plugins.length > 0 &&
    !unviewable.has(cache) &&
    typeof process === 'object' &&
    process.env != null &&
    process.env.NODE_ENV !== 'production' &&
    isDevelopment()
  ) {
    unviewable.add(cache)
    console.warn(
      `[${cache.prefix}] The cache given to configure was not made by createCache or createPluginCache of @umber-style/core, so its plugins (${plugins.map((plugin) => plugin.name).join(', ')}) are not applied to it. Make the cache with createCache, or leave the plugins out.`
    )
  }
  return cache.withStyleOptions(options)
}

/** Makes a cache: it turns styles into classes and inserts each class's rules once. */
export function createCache(options: CacheOptions = {}): Cache {
  return createPluginCache(options, NO_PLUGINS)
}

/**
 * `createCache` whose declarations go through `plugins` (the default style configured with them): their
 * names are part of its stamp. Not a public option: plugins are set only through `configure`.
 */
export function createPluginCache(options: CacheOptions, plugins: readonly CachePlugin[]): Cache {
  const {
    prefix = 'css',
    suffix = '',
    hasLabels = true,
    hasLayers = true,
    hasPruning = true,
    hasColorFallbacks = true,
    hasValueRepair = false,
    hasVendorPrefixes = true,
    hasScope = true,
    hasBaseClass = true,
  } = options
  // The one choice of a cache that changes after it is made (`setStyleMemo`); its views share it.
  let isStyleMemo = options.hasStyleMemo ?? false
  if (!PREFIX_PATTERN.test(prefix)) {
    throw new Error(`Invalid cache prefix "${prefix}": use lowercase letters, digits and hyphens.`)
  }
  assertSuffix(suffix)
  warnRenamedOption(prefix, options)
  const fingerprint = createFingerprint({
    prefix,
    suffix,
    hasLabels,
    hasLayers,
    hasPruning,
    hasBaseClass,
    hasScope,
    hasColorFallbacks,
    hasValueRepair,
    hasVendorPrefixes,
    tokens: options.tokenSignature ?? '',
    plugins: plugins.map((plugin) => plugin.name).join(','),
  })
  const page = readPage(options)
  const { hasDevChecks = isDevelopment(), onInsert } = options
  const layerNames = RULE_LAYERS.map((layer) => `${prefix}-${layer}`).join(',')
  const layerOrder = hasLayers ? `@layer ${layerNames};` : ''
  // Other options than the server's: the cache is made all the same, takes nothing from the page, and
  // says so when it is used.
  const difference = page ? readStampDifference(page, prefix, fingerprint) : ''
  if (difference !== '') {
    const refused = createRefusedCache(
      {
        prefix,
        hasLayers,
        nonce: options.nonce,
        document: page,
        layerOrder,
        hasBaseClass,
        hasDevChecks,
        hasScope,
        hasPruning,
        fingerprint,
      },
      difference
    )
    // So that `withPlugins` throws the same error, and says nothing of a cache it cannot view.
    readPluginViews().set(refused, refused.withStyleOptions)
    return refused
  }
  const registered = new Map<string, StyleObject>()
  const readClassLabel = (className: string): string => readLabel(registered.get(className) ?? {})
  const warnValue = hasDevChecks ? createWarner(prefix) : undefined
  const sheet = options.sheet ?? createOwnSheet(prefix, page, options, warnValue, plugins)
  const checkLater =
    hasDevChecks && page ? createCheckLater(prefix, page, sheet, readClassLabel) : undefined
  const scoping: Scoping = { prefix, hasScope }
  const tokenValues = new Map<string, string>()
  const pendingValues: (() => Readonly<Record<string, string>>)[] = []
  const repairMemo = new Map<string, string>()
  const repairingMemos: { clear(): void }[] = []
  // The memos of classes, emptied when the theme set that the conditions read is another one.
  const classMemos: { clear(): void }[] = []
  let themeSetText: string | undefined
  const registerThemeSet = (scope: ThemeSetScope): void => {
    scoping.themeSet = scope
    // A provider declares its set at every render: the same set compiles the same.
    const text = JSON.stringify(scope)
    if (text === themeSetText) return
    themeSetText = text
    for (const memo of classMemos) memo.clear()
  }
  const registerValues = (read: () => Readonly<Record<string, string>>): void => {
    pendingValues.push(read)
    repairMemo.clear()
    for (const memo of repairingMemos) memo.clear()
  }
  const readValue = (name: string): string | undefined => {
    for (const read of pendingValues.splice(0)) {
      for (const [variable, value] of Object.entries(read())) tokenValues.set(variable, value)
    }
    return tokenValues.get(name)
  }
  const reportRepair = warnValue
    ? (message: string) => (warnValue as (key: string, message: string) => void)(message, message)
    : undefined
  const reportUnread = hasDevChecks ? createUnreadReporter(prefix) : undefined
  /**
   * What tells the value of an `animation` under each condition: the names of each animation, made once
   * (forgotten with the values of the tokens when they are repaired). Without plugins that put declarations
   * under more than one condition (`isConditional`), only an animation whose steps hold a marked value with a
   * handler can have more than one name.
   */
  const addAnimationReader = (
    plain: CompileContext,
    readWritten: () => WrittenAs,
    hasValueRepair: boolean,
    isConditional: boolean
  ): void => {
    const names = new Map<string, Readonly<Record<string, string>> | undefined>()
    if (hasValueRepair) repairingMemos.push(names)
    const readNames = (name: string) => {
      if (!isConditional && readKeyframesHandlers(name).length === 0) return undefined
      if (!names.has(name)) {
        const { reported } = readWritten()
        names.set(name, createKeyframesRules(name, state.readKeyframesTheme, reported).names)
      }
      return names.get(name)
    }
    plain.readAnimation = (value) => {
      const values = toAnimationValues(value, readNames)
      return values && { values, handlers: readKeyframesHandlers(value) }
    }
  }
  /** A memo of contents for the style options of `written`, emptied with another theme set, and with the declared values when its compile reads them. */
  const makeContents = ({ hasValueRepair }: Required<StyleOptions>) => {
    const contents = createContentMemo()
    classMemos.push(contents)
    if (hasValueRepair) repairingMemos.push(contents)
    return contents
  }
  const toWrittenAs = (
    styleOptions: Required<StyleOptions>,
    withPlugins: readonly CachePlugin[] = plugins
  ): WrittenAs => {
    const plain: CompileContext = { ...styleOptions, scoping, readValue, repairMemo }
    // With none, the declarations are written as they always were: the context has no plugins.
    if (withPlugins.length > 0) plain.plugins = withPlugins
    const isConditional = readPluginConditions(withPlugins).length > 1
    addAnimationReader(plain, () => written, styleOptions.hasValueRepair, isConditional)
    // Made here when the memo is on already, else at the first call after `setStyleMemo(true)`.
    const contents = isStyleMemo && !warnValue ? makeContents(styleOptions) : undefined
    const merges = new Map<string, MergeMemo>()
    classMemos.push(merges)
    if (styleOptions.hasValueRepair) repairingMemos.push(merges)
    const written: WrittenAs = {
      ...styleOptions,
      plain,
      naming: { ...plain, hasVendorPrefixes: false },
      reported: { ...plain, report: reportRepair, reportUnread },
      adopt: (entry) => maker.adoptEntry(entry, written),
      merges,
      contents,
    }
    return written
  }
  const state: CacheState = {
    prefix,
    suffix,
    hasLabels,
    hasLayers,
    hasPruning,
    page,
    sheet,
    onInsert,
    warnValue,
    checkLater,
    layerOrder,
    layerOrderId: `${prefix}-layers`,
    insertedIds: new Set(),
    insertedRules: new Map(),
    used: new Set(),
    pinned: new Set(),
    pageThemes: new Map(),
    afters: new Map(),
    registered,
    entries: new Map(),
    themes: new Map(),
    roots: new Map(),
    sets: new Map(),
    themeNames: new Map(),
    fullThemeRules: new Map(),
    animations: new Map(),
    globals: new Map(),
    pageGlobals: new Map(),
    held: new Map(),
    releasing: new Set(),
    propertyRules: {},
    readKeyframesTheme: () => {
      throw new Error(
        'keyframes(): these steps are a function of the theme, and this cache has no theme: make the cache through an engine.'
      )
    },
    root: undefined,
    pageRoots: [],
    readArrived: () => undefined,
    own: toWrittenAs({ hasColorFallbacks, hasValueRepair, hasVendorPrefixes }),
    readCache: () => self,
  }
  const { insertedIds, insertedRules, used, pinned, own } = state
  const writer = createRuleWriter(state)
  const maker = createClassMaker(state, writer)
  const { getFullRules, extractPage, extractPageParts } = createExtractor(state, writer)
  if (page) adoptPage(state, page, writer.markUsed, plugins)

  const createCompilers = (written: WrittenAs) => {
    // Without the memo a call takes the path without it. With the development checks, which check
    // every call, there is no memo.
    const makeClass = (classOptions: ClassOptions, values: ClassValue[]): string => {
      if (!isStyleMemo || warnValue) return maker.cssWith(written, classOptions, values)
      written.contents ??= makeContents(written)
      return maker.cssWithMemo(written, classOptions, values)
    }
    return {
      css: (...values: ClassValue[]) => makeClass({}, values),
      cssIn: (layer: ClassLayer, ...values: ClassValue[]) => makeClass({ layer }, values),
      cssWith: (classOptions: ClassOptions, ...values: ClassValue[]) =>
        makeClass(classOptions, values),
      cssHeld: (classOptions: Omit<ClassOptions, 'after'>, ...values: ClassValue[]) =>
        maker.cssHeld(written, classOptions, values),
      createEntry: (style: WebStyleObject) => maker.createEntry(style, written),
      adoptEntry: (entry: SheetEntry) => maker.adoptEntry(entry, written),
      compileGlobal: (styles: GlobalStyleObject) => writer.compileGlobal(styles, written),
      insertKeyframes: (name: string) => writer.insertKeyframes(name, written),
      insertGlobal: (rules: GlobalRules, insertOptions?: GlobalInsertOptions) =>
        writer.insertGlobal(written, rules, insertOptions),
    }
  }

  // The cache with other style options, by those options: made once each; and with other plugins, by them.
  const views = new Map<string, Cache>()
  const pluginViewMaps = new WeakMap<readonly CachePlugin[], Map<string, Cache>>()
  const makeView = (styleOptions: StyleOptions, viewPlugins: readonly CachePlugin[]): Cache => {
    const viewOptions: Required<StyleOptions> = {
      hasColorFallbacks: styleOptions.hasColorFallbacks ?? hasColorFallbacks,
      hasValueRepair: styleOptions.hasValueRepair ?? hasValueRepair,
      hasVendorPrefixes: styleOptions.hasVendorPrefixes ?? hasVendorPrefixes,
    }
    const key = Object.values(viewOptions).join(':')
    const isOwn = viewPlugins === plugins
    if (isOwn && key === `${hasColorFallbacks}:${hasValueRepair}:${hasVendorPrefixes}`) return self
    let byKey = isOwn ? views : pluginViewMaps.get(viewPlugins)
    if (byKey === undefined) {
      byKey = new Map()
      pluginViewMaps.set(viewPlugins, byKey)
    }
    let view = byKey.get(key)
    if (view === undefined) {
      view = { ...self, ...createCompilers(toWrittenAs(viewOptions, viewPlugins)) }
      byKey.set(key, view)
    }
    return view
  }
  const withStyleOptions = (styleOptions: StyleOptions): Cache => makeView(styleOptions, plugins)

  const self: Cache = {
    prefix,
    hasLayers,
    nonce: options.nonce,
    document: page,
    layerOrder: state.layerOrder,
    registered,
    ...createCompilers(own),
    findEntry: (className) => state.entries.get(className),
    hasBaseClass,
    hasDevChecks,
    hasScope,
    hasPruning,
    usedVariables: used,
    markUsed: (names) => {
      const list = [...names]
      for (const name of list) pinned.add(name)
      writer.markUsed(list)
    },
    insertTheme: writer.insertTheme,
    insertRoot: writer.insertRoot,
    insertRootSet: writer.insertRootSet,
    insertThemeSet: writer.insertThemeSet,
    registerThemeSet,
    registerProperties: writer.registerProperties,
    registerValues,
    setStyleMemo: (hasStyleMemo) => {
      isStyleMemo = hasStyleMemo
    },
    setKeyframesTheme: (read) => {
      state.readKeyframesTheme = read
    },
    getAnimations: (className) => state.animations.get(className) ?? [],
    insertOnce: writer.insertOnce,
    getRules: (id) => insertedRules.get(id) ?? [],
    getFullRules,
    extract: () => ({
      css: sheet.rules.join(''),
      ids: [...insertedIds, ...state.globals.keys(), ...used],
    }),
    extractPage,
    extractPageParts,
    fingerprint,
    withStyleOptions,
  }
  // A cache that writes into a style element of a document is the one `findCache` gives for its prefix there.
  if (sheet.document) registerCache(sheet.document, self)
  readPluginViews().set(self, makeView)
  for (const plugin of plugins) plugin.connect?.(self)
  return self
}
