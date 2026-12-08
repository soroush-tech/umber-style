import type { ClassLayer, GlobalInsertOptions, GlobalRules, RuleLayer } from '../cacheTypes'
import { scanVariables, hashString } from '../text'
import {
  compileGlobalRules,
  createKeyframesRules,
  findAnimationNames,
  type GlobalStyleObject,
  isKeyframesName,
} from '../sheet'
import { createThemeRule, ROOT_SELECTOR, toDeclarationText } from '../theme'
import {
  type CacheState,
  type GlobalEntry,
  type RootEntry,
  type RootTheme,
  type ThemeEntry,
  VARIABLE_START,
  type WrittenAs,
} from './cacheState'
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

  /** The rule of a root theme with the variables `names`, and its color-scheme; none when that is nothing. */
  const createRootRules = (theme: RootTheme, names: Iterable<string>): readonly string[] => {
    const declared = [...names].map((name): [string, string] => [name, theme.declarations[name]])
    const body = toDeclarationText(declared) + theme.schemeText
    return body === '' ? [] : [createThemeRule(prefix, hasLayers, ROOT_SELECTOR, body)]
  }

  /** Removes the rule at `index` of the sheet, and moves down every place the cache keeps that is after it. */
  const removeAt = (remove: (index: number) => void, index: number): void => {
    remove(index)
    for (const entry of [...globals.values(), ...held.values()]) {
      entry.indexes = entry.indexes.map((position) => (position > index ? position - 1 : position))
    }
    for (const entry of themes.values()) {
      if (entry.index !== undefined && entry.index > index) entry.index--
    }
    const { root } = state
    if (root?.index !== undefined && root.index > index) root.index--
  }

  /** Writes the rule of the root theme anew with every variable written so far, after removing the one it had where the sheet can; a sheet that cannot keeps it, and the new rule, later, wins. */
  const writeRoot = (entry: RootEntry): void => {
    const rules = createRootRules(roots.get(entry.id) as RootTheme, entry.written)
    insertedRules.set(entry.id, rules)
    const { remove } = sheet
    if (entry.index !== undefined && remove) removeAt(remove, entry.index)
    entry.index = undefined
    const before = sheet.rules.length
    // Each rewrite is reported under a name of its own, so that what collects the reports takes it again.
    insertLayered(`${entry.id}-${hashString(rules.join(''))}`, rules)
    if (sheet.rules.length > before) entry.index = sheet.rules.length - 1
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

  const markUsed = (names: Iterable<string>): void => {
    if (!hasPruning) return
    const queue = [...names]
    const fresh: string[] = []
    for (const name of queue) {
      if (used.has(name)) continue
      used.add(name)
      fresh.push(name)
      // The value of a token in some theme may refer to another variable, which is then used too.
      for (const { declarations } of [...themes.values(), ...roots.values()]) {
        const value = declarations[name]
        if (value !== undefined) queue.push(...scanVariables(value, VARIABLE_START))
      }
    }
    if (fresh.length === 0) return
    fresh.forEach(writeProperty)
    for (const [className, entry] of themes) {
      writeTheme(
        className,
        entry,
        fresh.filter((name) => entry.declarations[name] !== undefined && !entry.written.has(name))
      )
    }
    const { root } = state
    if (root === undefined) return
    const { declarations } = roots.get(root.id) as RootTheme
    const added = fresh.filter((name) => declarations[name] !== undefined)
    if (added.length === 0) return
    for (const name of added) root.written.add(name)
    writeRoot(root)
  }

  const insertRoot = (
    id: string,
    declarations: Readonly<Record<string, string>>,
    colorScheme?: string
  ): void => {
    if (!roots.has(id)) {
      roots.set(id, { declarations, schemeText: colorScheme ? `color-scheme:${colorScheme};` : '' })
      themeNames.set(id, Object.keys(declarations))
    }
    if (state.root?.id === id) return
    // The rules of the page stand for the root theme of the server; from now on the cache writes it.
    for (const rule of state.pageRoots) if (rule) deleteCssRule(rule)
    state.pageRoots = []
    if (state.root) {
      insertedIds.delete(state.root.id)
      insertedRules.delete(state.root.id)
    }
    insertedIds.add(id)
    const names = Object.keys(declarations)
    const isUsed = (name: string) => !hasPruning || used.has(name)
    const entry: RootEntry = {
      id,
      written: new Set(names.filter(isUsed)),
      index: state.root?.index,
    }
    state.root = entry
    writeRoot(entry)
    // A value of this theme may refer to a variable that no rule uses yet: marking it writes it.
    markUsed(
      [...entry.written].flatMap((name) => scanVariables(declarations[name], VARIABLE_START))
    )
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
    insertRoot,
    insertTheme,
    insertOnce,
  }
}
