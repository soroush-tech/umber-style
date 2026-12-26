import type { PageExtractOptions, PageParts } from '../cacheTypes'
import { isKeyframesName } from '../sheet'
import { scanVariables } from '../text'
import { createThemeRule, toDeclarationText } from '../theme'
import { type CacheState, type RootTheme, VARIABLE_START } from './cacheState'
import { listRootNames, readRootReferences } from './rootBlocks'
import type { createRuleWriter } from './writeRules'

/** Orders distinct strings by UTF-16 code unit, what a sort without a compare function does. */
function compareCodeUnits(first: string, second: string): number {
  return first < second ? -1 : 1
}

/** Adds to `names` every variable that the theme values of `themeIds` bring in for a name already in it. */
function addThemeReferences(
  names: Set<string>,
  themeIds: readonly string[],
  readReferences: (id: string, name: string) => readonly string[]
): void {
  const queue = [...names]
  for (const queued of queue) {
    for (const id of themeIds) {
      for (const name of readReferences(id, queued)) {
        if (!names.has(name)) queue.push(name)
        names.add(name)
      }
    }
  }
}

/** What gives the CSS of a cache or of one page. */
export function createExtractor(state: CacheState, writer: ReturnType<typeof createRuleWriter>) {
  const { prefix, hasLayers, hasPruning, layerOrder, pinned, themes, roots, themeNames } = state
  const { insertedRules, afters, animations, globals, fullThemeRules } = state
  const { createRootRules, forgetRoots, readKeyframesRules, wrapInLayer } = writer

  /** The full rules of the theme class or root theme `id`, which declares the variables `names`. */
  const createFullThemeRules = (id: string, names: readonly string[]): readonly string[] => {
    const entry = themes.get(id)
    const properties = names.flatMap((name) => state.propertyRules[name] ?? [])
    const rootTheme = roots.get(id)
    if (rootTheme) {
      return [...properties, ...createRootRules(rootTheme, listRootNames(rootTheme))]
    }
    if (entry === undefined) return [...properties, ...(insertedRules.get(id) ?? [])]
    const body = toDeclarationText(Object.entries(entry.declarations)) + entry.schemeText
    return [...properties, ...(body ? [createThemeRule(prefix, hasLayers, `.${id}`, body)] : [])]
  }

  const getFullRules = (id: string): readonly string[] => {
    const names = themeNames.get(id)
    // A class: the rules it was written with, kept as they are while the cache holds the class.
    if (names === undefined) return insertedRules.get(id) ?? []
    // A theme class or a root theme is named by what it declares: its rules are made once, and again
    // only when the `@property` rules change (`registerProperties`).
    let rules = fullThemeRules.get(id)
    if (rules === undefined) {
      rules = createFullThemeRules(id, names)
      fullThemeRules.set(id, rules)
    }
    return rules
  }

  /**
   * What orders the classes of a page: by name, then every props class (one with an `after`, its base class),
   * by the name of that base. An element may have more than its base in front of its props class, as the class
   * of a static component that it wraps, and only the props classes come after all of those whatever the names.
   */
  const readSortKey = (id: string): string => {
    const after = afters.get(id)
    return after === undefined ? `0${id}` : `1${after}|${id}`
  }

  /** The variables that the theme class `id` declares. */
  const readNames = (id: string): readonly string[] => themeNames.get(id) as readonly string[]

  /** The rules that the cache wrote under `id`, a class or a theme class it made. */
  const readRules = (id: string): readonly string[] => insertedRules.get(id) as readonly string[]

  /** The variables a page needs declared: those its rules (of classes, and `@keyframes` and global rules) refer to, those marked from outside, and what the values of the themes in play refer to. */
  const collectPageVariables = (
    classIds: readonly string[],
    themeIds: readonly string[],
    otherRules: readonly string[]
  ) => {
    const names = new Set(pinned)
    const addVariables = (rule: string): void => {
      for (const name of scanVariables(rule, VARIABLE_START)) names.add(name)
    }
    for (const id of classIds) readRules(id).forEach(addVariables)
    otherRules.forEach(addVariables)
    addThemeReferences(names, themeIds, (id, name) => {
      const entry = themes.get(id)
      if (entry !== undefined) {
        const value = entry.declarations[name]
        return value === undefined ? [] : scanVariables(value, VARIABLE_START)
      }
      return readRootReferences(roots.get(id) as RootTheme, name)
    })
    return names
  }

  /** The rule of a theme class for a page: with pruning, only the variables in `names`, and its color-scheme. */
  const createPageThemeRules = (id: string, names: ReadonlySet<string>): readonly string[] => {
    const entry = themes.get(id)
    const set = roots.get(id)
    if (entry === undefined && set !== undefined) {
      const all = listRootNames(set)
      return createRootRules(set, hasPruning ? all.filter((name) => names.has(name)) : all)
    }
    if (entry === undefined) return readRules(id)
    const wanted = Object.keys(entry.declarations).filter((name) => names.has(name))
    const body =
      toDeclarationText(wanted.map((name) => [name, entry.declarations[name]])) + entry.schemeText
    return body === '' ? [] : wrapInLayer([`.${id}{${body}}`], 'theme')
  }

  const extractPageParts = (
    classNames: Iterable<string>,
    pageOptions: PageExtractOptions = {}
  ): PageParts => {
    forgetRoots()
    const {
      themes: offered = [],
      animations: named = [],
      carried = new Set<string>(),
      rendered = new Set<string>(),
      roots: recordedRoots,
    } = pageOptions
    const wanted = new Set([...classNames, ...offered])
    const themeIds = [...wanted].filter((name) => themeNames.has(name)).sort(compareCodeUnits)
    const classStart = `${prefix}-`
    // The key of each class is made once, not in every comparison; the keys differ, so the order is
    // the one a comparison of the keys gives.
    const classIds = [...wanted]
      .filter((name) => name.startsWith(classStart) && !themeNames.has(name))
      .filter((name) => insertedRules.has(name))
      .map((id): [string, string] => [readSortKey(id), id])
      .sort(([first], [second]) => (first < second ? -1 : 1))
      .map(([, id]) => id)
    // The global rules of this page: those of the app, and those of a component that the page rendered.
    const pageSets = [...globals].filter(
      ([id, entry]) => entry.appCount > 0 || rendered.has(id) || carried.has(id)
    )
    const pageAnimations = [
      ...classIds.flatMap((id) => animations.get(id) ?? []),
      ...pageSets.flatMap(([, entry]) => entry.animations),
    ]
    const keyframesRules = [...new Set([...pageAnimations, ...named])]
      .filter((name) => isKeyframesName(name) && !carried.has(name))
      .sort(compareCodeUnits)
      .flatMap((name) => readKeyframesRules(name))
    const allGlobalRules = pageSets.flatMap(([, entry]) => entry.rules)
    // The root theme of the page is the one in the sheet, when the app declared it, or when a render
    // declared it and this page's markup carries its style element: a page that rendered none has none.
    // The markup of a page under a cache provider names its root by a marker (`rendered`), found by id
    // whichever root the cache holds now. A page that has its roots recorded (a render context) holds
    // exactly those, found by id.
    const { root } = state
    const inSheet =
      root !== undefined && (!root.isRendered || carried.has(root.id)) ? [root.id] : []
    const marked = [...rendered].filter((id) => roots.has(id)).sort(compareCodeUnits)
    const rootIds =
      recordedRoots === undefined
        ? [...new Set([...inSheet, ...marked])]
        : [...recordedRoots].filter((id) => roots.has(id)).sort(compareCodeUnits)
    const allThemeIds = [...rootIds, ...themeIds]
    const names = hasPruning
      ? collectPageVariables(classIds, allThemeIds, [...keyframesRules, ...allGlobalRules])
      : new Set<string>()
    // A carried theme element holds the `@property` rules of the variables its theme declares.
    const covered = new Set(allThemeIds.filter((id) => carried.has(id)).flatMap(readNames))
    const declared = hasPruning ? names : allThemeIds.flatMap(readNames)
    const { propertyRules } = state
    const properties = [...new Set(declared)]
      .filter((name) => propertyRules[name] !== undefined && !covered.has(name))
      .sort(compareCodeUnits)
    const newRoots = rootIds.filter((id) => !carried.has(id))
    const newThemes = themeIds.filter((id) => !carried.has(id))
    const newGlobals = pageSets.filter(([id]) => !carried.has(id))
    const newClasses = classIds.filter((id) => !carried.has(id))
    const rootRules = newRoots.flatMap((id) => {
      const theme = roots.get(id) as RootTheme
      const all = listRootNames(theme)
      return createRootRules(theme, hasPruning ? all.filter((name) => names.has(name)) : all)
    })
    const themeRules = [...rootRules, ...newThemes.flatMap((id) => createPageThemeRules(id, names))]
    const globalRules = newGlobals.flatMap(([, entry]) => entry.rules)
    const classRules = newClasses.flatMap(readRules)
    const hasLayered = themeRules.length + globalRules.length + classRules.length > 0
    const globalCss = [
      hasLayers && hasLayered ? layerOrder : '',
      ...properties.map((name) => propertyRules[name]),
      ...keyframesRules,
      ...themeRules,
      ...globalRules,
    ].join('')
    return {
      global: { css: globalCss, ids: [...newRoots, ...newThemes, ...newGlobals.map(([id]) => id)] },
      classes: { css: classRules.join(''), ids: newClasses },
    }
  }

  const extractPage = (classNames: Iterable<string>, pageOptions?: PageExtractOptions) => {
    const { global, classes } = extractPageParts(classNames, pageOptions)
    return { css: global.css + classes.css, ids: [...global.ids, ...classes.ids] }
  }

  return { getFullRules, extractPageParts, extractPage }
}
