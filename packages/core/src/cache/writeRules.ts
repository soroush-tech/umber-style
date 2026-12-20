import type {
  ClassLayer,
  GlobalInsertOptions,
  GlobalRules,
  RootInsertOptions,
  RuleLayer,
  ThemeBlock,
} from '../cacheTypes'
import { scanVariables, hashString } from '../text'
import {
  compileGlobalRules,
  createKeyframesRules,
  findAnimationNames,
  type GlobalStyleObject,
  isKeyframesName,
} from '../sheet'
import { ROOT_SELECTOR, rootLiveRules, toDeclarationText } from '../theme'
import {
  type CacheState,
  type GlobalEntry,
  type RootBlock,
  type RootEntry,
  type RootTheme,
  type ThemeEntry,
  VARIABLE_START,
  type WrittenAs,
} from './cacheState'
import { createRootRuleList, listRootNames, readRootReferences } from './rootBlocks'
import { readResetCount } from './resetEpoch'
import { deleteCssRule } from './sheets'
import { reportGlobalValues } from './valueReports'

/** What writes the rules of a cache into its sheet. */
export function createRuleWriter(state: CacheState) {
  const { prefix, hasLayers, hasPruning, sheet, onInsert, checkLater, warnValue } = state
  const { layerOrder, layerOrderId, insertedIds, insertedRules, used, pageThemes } = state
  const { themes, roots, themeNames, fullThemeRules, animations, globals, held, pageGlobals } =
    state

  const wrapInLayer = (rules: readonly string[], layer?: RuleLayer): readonly string[] =>
    hasLayers && layer ? rules.map((rule) => `@layer ${prefix}-${layer}{${rule}}`) : rules

  // The order statement goes in before the first rule, once; a server render already marked it.
  const insertLayerOrder = (): void => {
    if (hasLayers && !insertedIds.has(layerOrderId)) {
      insertedIds.add(layerOrderId)
      sheet.insert(layerOrder)
      onInsert?.(layerOrderId, layerOrder)
    }
  }

  /** Writes `layered` after the layer order statement, and reports them under `name`; with `indexes`, the place of each rule that the sheet took is added to it. */
  const insertLayered = (name: string, layered: readonly string[], indexes?: number[]): void => {
    if (layered.length === 0) return
    insertLayerOrder()
    if (indexes) {
      for (const rule of layered) {
        const index = sheet.rules.length
        sheet.insert(rule)
        if (sheet.rules.length > index) indexes.push(index)
      }
    } else for (const rule of layered) sheet.insert(rule)
    onInsert?.(name, layered.join(''))
    checkLater?.(layered)
  }

  /** The rules of a root theme or a theme set with the variables `names`, and its color-schemes; none when that is nothing. */
  const createRootRules = (theme: RootTheme, names: Iterable<string>): readonly string[] =>
    createRootRuleList(prefix, hasLayers, theme, names)

  /** Removes the rule at `index` of the sheet, and moves down every place the cache keeps that is after it. */
  const removeAt = (remove: (index: number) => void, index: number): void => {
    remove(index)
    for (const entry of [...globals.values(), ...held.values()]) {
      entry.indexes = entry.indexes.map((position) => (position > index ? position - 1 : position))
    }
    for (const entry of themes.values()) {
      if (entry.index !== undefined && entry.index > index) entry.index--
    }
    for (const entry of [state.root, ...state.sets.values()]) {
      if (entry) entry.indexes = entry.indexes.map((at) => (at > index ? at - 1 : at))
    }
  }

  /** Writes the rules of the root theme or theme set anew with every variable written so far, after removing the ones it had where the sheet can; a sheet that cannot keeps them, and the new rules, later, win. */
  const writeRoot = (entry: RootEntry): void => {
    const rules = createRootRules(roots.get(entry.id) as RootTheme, entry.written)
    insertedRules.set(entry.id, rules)
    const { remove } = sheet
    if (remove) for (const index of [...entry.indexes].reverse()) removeAt(remove, index)
    entry.indexes = []
    // Each rewrite is reported under a name of its own, so that what collects the reports takes it again.
    insertLayered(`${entry.id}-${hashString(rules.join(''))}`, rules, entry.indexes)
  }

  /** Writes `names` for a theme class: a rule of its own, or in place of the rule it has when the sheet can replace. */
  const writeTheme = (className: string, entry: ThemeEntry, names: readonly string[]): void => {
    const added = toDeclarationText(names.map((name) => [name, entry.declarations[name]]))
    const ownScheme = entry.isSent ? '' : entry.schemeText
    const first = entry.isStarted ? '' : ownScheme
    if (added + first === '') return
    // What is added is reported as a rule of its own, whether the sheet replaces the rule or appends.
    const part = wrapInLayer([`.${className}{${added + first}}`], 'theme')
    const reported = entry.isStarted ? `${className}-${hashString(added)}` : className
    entry.isStarted = true
    for (const name of names) entry.written.add(name)
    entry.variables += added
    const { index } = entry
    if (sheet.replace && index !== undefined) {
      const rules = wrapInLayer([`.${className}{${entry.variables + ownScheme}}`], 'theme')
      sheet.replace(index, rules[0])
      entry.rules = rules
      onInsert?.(reported, part[0])
    } else {
      const before = sheet.rules.length
      insertLayered(reported, part)
      if (sheet.replace && sheet.rules.length > before) entry.index = sheet.rules.length - 1
      entry.rules = [...entry.rules, ...part]
    }
    insertedRules.set(className, entry.rules)
  }

  /** Writes the `@property` rule of the variable `name`, once; the rule of the same text is never written twice, a changed one is written after it and wins. */
  const writeProperty = (name: string): void => {
    const rule = state.propertyRules[name]
    if (rule === undefined) return
    if (insertOnce(`@property:${name}:${hashString(rule)}`, [rule])) insertedRules.set(name, [rule])
  }

  const registerProperties = (rules: Readonly<Record<string, string>>): void => {
    state.propertyRules = rules
    fullThemeRules.clear()
    for (const name of Object.keys(rules)) {
      if (!hasPruning || used.has(name)) writeProperty(name)
    }
  }

  /** The `@keyframes` rules of `name` (one, or one for each name it has under the conditions of plugins): those written, else made now, written as `written` says. */
  const readKeyframesRules = (name: string, written: WrittenAs = state.own): readonly string[] =>
    insertedRules.get(name) ??
    createKeyframesRules(name, state.readKeyframesTheme, written.reported).rules

  /** Writes the `@keyframes` rules of the registered `name` once, outside every layer, unless the page has them. */
  const writeKeyframes = (name: string, written: WrittenAs): void => {
    const id = `@keyframes:${name}`
    if (insertedIds.has(id)) return
    const rules = readKeyframesRules(name, written)
    // Read by the element that animates, which may be any: a value in a step keeps its rule on :root in step.
    rootLiveRules(rules)
    insertOnce(id, rules)
    insertedRules.set(name, rules)
  }

  /** Inserts the rules of a class once, after the `@keyframes` rules of the animations they use (written as `written` says); with `indexes`, the places of its rules are added to it. */
  const insertClass = (
    className: string,
    rules: readonly string[],
    layer: ClassLayer,
    written: WrittenAs,
    indexes?: number[]
  ): void => {
    if (insertedIds.has(className)) return
    const names = findAnimationNames(rules)
    if (names.length > 0) {
      animations.set(className, names)
      for (const name of names) writeKeyframes(name, written)
    }
    insertOnce(className, rules, layer, indexes)
  }

  const insertKeyframes = (name: string, written: WrittenAs): void => {
    if (!isKeyframesName(name)) {
      throw new TypeError(
        `insertKeyframes(): "${name}" is not a name that keyframes() returned, so there is no rule to write.`
      )
    }
    writeKeyframes(name, written)
  }

  /** Marks `names` used, and every variable that the value of one refers to; returns those not used before. */
  const collectFresh = (names: Iterable<string>): string[] => {
    const queue = [...names]
    const fresh: string[] = []
    for (const name of queue) {
      if (used.has(name)) continue
      used.add(name)
      fresh.push(name)
      // The value of a token in some theme may refer to another variable, which is then used too.
      for (const { declarations } of themes.values()) {
        const value = declarations[name]
        if (value !== undefined) queue.push(...scanVariables(value, VARIABLE_START))
      }
      for (const theme of roots.values()) queue.push(...readRootReferences(theme, name))
    }
    return fresh
  }

  /** Writes what the variables `fresh` need: their `@property` rules and the declarations of every theme and root. */
  const writeFresh = (fresh: readonly string[]): void => {
    fresh.forEach(writeProperty)
    for (const [className, entry] of themes) {
      writeTheme(
        className,
        entry,
        fresh.filter((name) => entry.declarations[name] !== undefined && !entry.written.has(name))
      )
    }
    for (const entry of [state.root, ...state.sets.values()]) {
      if (entry === undefined) continue
      const theme = roots.get(entry.id) as RootTheme
      const added = fresh.filter((name) => theme.blocks.some((block) => name in block.declarations))
      if (added.length === 0) continue
      for (const name of added) entry.written.add(name)
      writeRoot(entry)
    }
  }

  /**
   * Forgets the root theme and the theme sets once after each `resetForTests`, removing their rules where
   * the sheet can, so that a cache a test holds across the reset starts the next test with none.
   */
  let seenResets = readResetCount()
  const forgetRoots = (): void => {
    if (seenResets === readResetCount()) return
    seenResets = readResetCount()
    const { remove } = sheet
    for (const entry of [state.root, ...state.sets.values()]) {
      if (entry === undefined) continue
      insertedIds.delete(entry.id)
      insertedRules.delete(entry.id)
      while (remove && entry.indexes.length > 0) removeAt(remove, entry.indexes.pop() as number)
    }
    state.root = undefined
    state.sets.clear()
  }

  const markUsed = (names: Iterable<string>): void => {
    forgetRoots()
    if (!hasPruning) return
    const fresh = collectFresh(names)
    if (fresh.length > 0) writeFresh(fresh)
  }

  const toRootTheme = (blocks: readonly ThemeBlock[]): RootTheme => ({
    blocks: blocks.map(({ selector, wraps = [], declarations, colorScheme }): RootBlock => ({
      selector,
      wraps,
      declarations,
      schemeText: colorScheme ? `color-scheme:${colorScheme};` : '',
    })),
  })

  /** Registers `blocks` under `id` and returns the entry that starts with every variable in use. */
  const startSet = (
    id: string,
    blocks: readonly ThemeBlock[],
    index: number[],
    isRendered = false
  ): RootEntry => {
    if (!roots.has(id)) {
      const theme = toRootTheme(blocks)
      roots.set(id, theme)
      themeNames.set(id, listRootNames(theme))
    }
    const theme = roots.get(id) as RootTheme
    insertedIds.add(id)
    const isUsed = (name: string) => !hasPruning || used.has(name)
    return { id, written: new Set(listRootNames(theme).filter(isUsed)), indexes: index, isRendered }
  }

  /** Writes the entry that `startSet` made, then what its values refer to: a variable that no rule uses yet is written by marking it. */
  const writeStarted = (entry: RootEntry): void => {
    writeRoot(entry)
    const theme = roots.get(entry.id) as RootTheme
    markUsed([...entry.written].flatMap((name) => readRootReferences(theme, name)))
  }

  const insertRootSet = (
    id: string,
    blocks: readonly ThemeBlock[],
    { isRendered = false }: RootInsertOptions = {}
  ): void => {
    forgetRoots()
    if (state.root?.id === id) {
      // The app declaring what a render declared makes it the app's: every page has it.
      if (!isRendered) state.root.isRendered = false
      return
    }
    // The rules of the page stand for the root theme of the server; from now on the cache writes it.
    for (const rule of state.pageRoots) if (rule) deleteCssRule(rule)
    state.pageRoots = []
    if (state.root) {
      insertedIds.delete(state.root.id)
      insertedRules.delete(state.root.id)
    }
    const entry = startSet(id, blocks, state.root?.indexes ?? [], isRendered)
    state.root = entry
    writeStarted(entry)
  }

  const insertRoot = (
    id: string,
    declarations: Readonly<Record<string, string>>,
    colorScheme?: string,
    options?: RootInsertOptions
  ): void => insertRootSet(id, [{ selector: ROOT_SELECTOR, declarations, colorScheme }], options)

  const insertThemeSet = (id: string, blocks: readonly ThemeBlock[]): void => {
    forgetRoots()
    if (state.sets.has(id)) return
    const entry = startSet(id, blocks, [])
    state.sets.set(id, entry)
    writeStarted(entry)
  }

  const insertTheme = (
    className: string,
    declarations: Readonly<Record<string, string>>,
    colorScheme?: string
  ): void => {
    const schemeText = colorScheme ? `color-scheme:${colorScheme};` : ''
    themeNames.set(className, Object.keys(declarations))
    const body = toDeclarationText(Object.entries(declarations)) + schemeText
    if (!hasPruning) {
      insertOnce(className, body ? [`.${className}{${body}}`] : [], 'theme')
      return
    }
    if (themes.has(className)) return
    // A theme class that the page has a rule for has its color-scheme, and the variables of that rule.
    const sent = pageThemes.get(className)
    const isSent = sent !== undefined
    insertedIds.add(className)
    const names = Object.keys(declarations)
    const written = new Set(isSent ? names.filter((name) => sent.has(name)) : [])
    const entry: ThemeEntry = {
      declarations,
      schemeText,
      isSent,
      isStarted: false,
      written,
      variables: '',
      index: undefined,
      rules: [],
    }
    themes.set(className, entry)
    insertedRules.set(className, [])
    // A value of this theme may refer to a variable that no rule uses yet.
    markUsed(
      names
        .filter((name) => used.has(name))
        .flatMap((name) => scanVariables(declarations[name], VARIABLE_START))
    )
    writeTheme(
      className,
      entry,
      names.filter((name) => used.has(name) && !entry.written.has(name))
    )
  }

  function insertOnce(
    id: string,
    rules: readonly string[],
    layer?: RuleLayer,
    indexes?: number[]
  ): boolean {
    if (insertedIds.has(id)) return false
    insertedIds.add(id)
    const layered = wrapInLayer(rules, layer)
    insertedRules.set(id, layered)
    insertLayered(id, layered, indexes)
    if (hasPruning) markUsed(rules.flatMap((rule) => scanVariables(rule, VARIABLE_START)))
    return true
  }

  const compileGlobal = (styles: GlobalStyleObject, written: WrittenAs): GlobalRules => {
    const flat = compileGlobalRules(styles, written.reported)
    if (warnValue) reportGlobalValues(warnValue, styles)
    // A global rule is read by any element: a value in it keeps its rule on :root in step.
    rootLiveRules(flat)
    const rules = wrapInLayer(flat, 'global')
    const id = `${prefix}-global-${hashString(rules.join(''))}`
    return { id, rules, animations: findAnimationNames(flat) }
  }

  /** Whether the page has every one of `rules`, not taken by another set. */
  const hasPageRules = (rules: readonly string[]): boolean =>
    rules.every((rule) => pageGlobals.get(rule)?.length)

  /** The rules of the page for `rules`, taken so that no other set takes them, when the page has every one of them; else undefined. */
  const takePageRules = (rules: readonly string[]): (CSSRule | undefined)[] | undefined => {
    if (!hasPageRules(rules)) return undefined
    return rules.map((rule) => (pageGlobals.get(rule) as (CSSRule | undefined)[]).shift())
  }

  /** Writes the rules of `global`, or takes them over from the page, after the `@keyframes` rules they use. */
  const writeGlobal = (
    { id, rules, animations: names }: GlobalRules,
    written: WrittenAs
  ): GlobalEntry => {
    for (const name of names) writeKeyframes(name, written)
    // A style element that React put in the head in this commit is not read yet: the watch reports it
    // after the commit, so what it has noticed is read now.
    if (!hasPageRules(rules)) state.readArrived()
    const pageRules = takePageRules(rules)
    const indexes: number[] = []
    // A set with no rules counts as on the page: it writes nothing, not even the layer order.
    if (pageRules === undefined) {
      insertLayerOrder()
      for (const rule of rules) {
        const index = sheet.rules.length
        sheet.insert(rule)
        if (sheet.rules.length > index) indexes.push(index)
      }
      onInsert?.(id, rules.join(''))
      checkLater?.(rules)
    }
    const entry: GlobalEntry = {
      count: 0,
      appCount: 0,
      rules,
      animations: names,
      indexes,
      pageRules,
    }
    // Registered before the variables are marked: marking can write the root rule anew, which moves the
    // places of every entry in `globals`, and this one must be among them.
    globals.set(id, entry)
    markUsed(rules.flatMap((rule) => scanVariables(rule, VARIABLE_START)))
    return entry
  }

  /** Removes the rules of a set that nothing holds any more, unless they cannot be removed: then they stay, and count as written. */
  const removeGlobal = (id: string, entry: GlobalEntry): void => {
    const { pageRules, indexes } = entry
    const { remove } = sheet
    if (pageRules ? pageRules.includes(undefined) : remove === undefined) return
    globals.delete(id)
    pageRules?.forEach((rule) => deleteCssRule(rule as CSSRule))
    for (let position = indexes.length - 1; position >= 0; position--) {
      removeAt(remove as (index: number) => void, indexes[position])
    }
  }

  const insertGlobal = (
    written: WrittenAs,
    global: GlobalRules,
    { isRendered = false }: GlobalInsertOptions = {}
  ): (() => void) => {
    const { id } = global
    const entry = globals.get(id) ?? writeGlobal(global, written)
    const forApp = isRendered ? 0 : 1
    entry.count++
    entry.appCount += forApp
    let isReleased = false
    return () => {
      if (isReleased) return
      isReleased = true
      entry.count--
      entry.appCount -= forApp
      if (entry.count === 0) removeGlobal(id, entry)
    }
  }

  return {
    compileGlobal,
    insertGlobal,
    wrapInLayer,
    insertLayerOrder,
    createRootRules,
    removeAt,
    registerProperties,
    readKeyframesRules,
    writeKeyframes,
    insertClass,
    insertKeyframes,
    markUsed,
    forgetRoots,
    insertRoot,
    insertRootSet,
    insertThemeSet,
    insertTheme,
    insertOnce,
  }
}
