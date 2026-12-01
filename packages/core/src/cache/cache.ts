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
import { createDevChecker, createWarner, isDevelopment, warnRenamedOption } from '../dev'
import type { GlobalStyleObject, SheetEntry } from '../sheet'
import { type CompileContext, readLabel, type StyleObject, type WebStyleObject } from '../style'
import { adoptPage, assertServerStamp, readPage } from './adoptPage'
import { joinPageCheck, registerCache } from './cacheRegistry'
import { type CacheState, type MergeMemo, RULE_LAYERS, type WrittenAs } from './cacheState'
import { createContentMemo } from './contentMemo'
import { createExtractor } from './extractPage'
import { createFingerprint } from './fingerprint'
import { createClassMaker } from './makeClass'
import { createOwnSheet } from './sheets'
import { createRuleWriter } from './writeRules'

const PREFIX_PATTERN = /^[a-z][a-z0-9-]*$/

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

/** Makes a cache: it turns styles into classes and inserts each class's rules once. */
export function createCache(options: CacheOptions = {}): Cache {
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
    hasStyleMemo = false,
  } = options
  if (!PREFIX_PATTERN.test(prefix)) {
    throw new Error(`Invalid cache prefix "${prefix}": use lowercase letters, digits and hyphens.`)
  }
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
  })
  const page = readPage(options)
  if (page) assertServerStamp(page, prefix, fingerprint)
  const { hasDevChecks = page !== undefined && isDevelopment(), onInsert } = options
  const registered = new Map<string, StyleObject>()
  const readClassLabel = (className: string): string => readLabel(registered.get(className) ?? {})
  const warnValue = hasDevChecks ? createWarner(prefix) : undefined
  const sheet = options.sheet ?? createOwnSheet(prefix, page, options, warnValue)
  const checkLater =
    hasDevChecks && page ? createCheckLater(prefix, page, sheet, readClassLabel) : undefined
  const scoping = { prefix, hasScope }
  const tokenValues = new Map<string, string>()
  const pendingValues: (() => Readonly<Record<string, string>>)[] = []
  const repairMemo = new Map<string, string>()
  const repairingMemos: { clear(): void }[] = []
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
  const toWrittenAs = (styleOptions: Required<StyleOptions>): WrittenAs => {
    const plain: CompileContext = { ...styleOptions, scoping, readValue, repairMemo }
    const contents = hasStyleMemo && !warnValue ? createContentMemo() : undefined
    const merges = new Map<string, MergeMemo>()
    if (styleOptions.hasValueRepair) repairingMemos.push(merges)
    if (contents && styleOptions.hasValueRepair) repairingMemos.push(contents)
    const written: WrittenAs = {
      ...styleOptions,
      plain,
      naming: { ...plain, hasVendorPrefixes: false },
      reported: { ...plain, report: reportRepair },
      adopt: (entry) => maker.adoptEntry(entry, written),
      merges,
      contents,
    }
    return written
  }
  const layerNames = RULE_LAYERS.map((layer) => `${prefix}-${layer}`).join(',')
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
    layerOrder: hasLayers ? `@layer ${layerNames};` : '',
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
  if (page) adoptPage(state, page, writer.markUsed)

  const createCompilers = (written: WrittenAs) => {
    // Without the memo the cache takes the path it always took: the choice is made here, once.
    const makeClass = written.contents ? maker.cssWithMemo : maker.cssWith
    return {
      css: (...values: ClassValue[]) => makeClass(written, {}, values),
      cssIn: (layer: ClassLayer, ...values: ClassValue[]) => makeClass(written, { layer }, values),
      cssWith: (classOptions: ClassOptions, ...values: ClassValue[]) =>
        makeClass(written, classOptions, values),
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

  // The cache with other style options, by those options: made once each.
  const views = new Map<string, Cache>()
  const withStyleOptions = (styleOptions: StyleOptions): Cache => {
    const viewOptions: Required<StyleOptions> = {
      hasColorFallbacks: styleOptions.hasColorFallbacks ?? hasColorFallbacks,
      hasValueRepair: styleOptions.hasValueRepair ?? hasValueRepair,
      hasVendorPrefixes: styleOptions.hasVendorPrefixes ?? hasVendorPrefixes,
    }
    const key = Object.values(viewOptions).join(':')
    if (key === `${hasColorFallbacks}:${hasValueRepair}:${hasVendorPrefixes}`) return self
    let view = views.get(key)
    if (view === undefined) {
      view = { ...self, ...createCompilers(toWrittenAs(viewOptions)) }
      views.set(key, view)
    }
    return view
  }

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
    registerProperties: writer.registerProperties,
    registerValues,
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
  return self
}
