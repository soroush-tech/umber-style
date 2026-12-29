import type { ClassLayer, ClassOptions, ClassValue, HeldClass } from '../cacheTypes'
import { describeClass } from '../dev'
import {
  createSheetEntry,
  type EntryRole,
  type EntrySource,
  isSheetEntry,
  readEntrySource,
  type SheetEntry,
} from '../sheet'
import {
  compileStyleRules,
  finishStyle,
  mergeStyles,
  readCompositionKey,
  readLabel,
  searchStyle,
  type StyleObject,
  type WebStyleObject,
} from '../style'
import { hashString, toLabelPart } from '../text'
import { rootLiveStyle } from '../theme'
import type { CacheState, HeldEntry, MergeMemo, WrittenAs } from './cacheState'
import { sortClassValues, splitClassNames } from './classValues'
import { type ContentMemo, readStableStyle } from './contentMemo'
import { createStyleSelector, deleteCssRule } from './sheets'
import { hasCarry, readCarried } from './carryStyles'
import { createLeftOutReporter, reportValues } from './valueReports'
import type { createRuleWriter } from './writeRules'

/**
 * The CSS text of the style of an entry from its rules compiled for `&`: the body of the rule of its
 * declarations, then the other rules as they are (`&:hover{...}`, `@media (...){&{...}}`).
 */
function toEntryStyles(rules: readonly string[]): string {
  const [first = '', ...rest] = rules
  return first.startsWith('&{') ? first.slice(2, -1) + rest.join('') : rules.join('')
}

/** How many merges of class names a cache remembers for each set of style options; the oldest leaves first. */
const MERGE_LIMIT = 1000

/** The style objects among `values` when every value is one or left out as falsy, else undefined (none: undefined). */
function readPlainStyles(values: readonly ClassValue[]): StyleObject[] | undefined {
  const styles: StyleObject[] = []
  for (const value of values) {
    if (!value) continue
    if (typeof value !== 'object' || Array.isArray(value) || isSheetEntry(value)) return undefined
    styles.push(value as StyleObject)
  }
  return styles.length > 0 ? styles : undefined
}

/** The key of a merge of `values` in `merges` when every value is a class string, else undefined. */
function readMergeKey(
  values: readonly ClassValue[],
  layer: ClassLayer,
  label: string | undefined,
  after: string
): string | undefined {
  let names = ''
  for (let index = 0; index < values.length; index++) {
    const value = values[index]
    if (typeof value !== 'string') return undefined
    names += index === 0 ? value : ` ${value}`
  }
  return `${layer}\n${label ?? ''}\n${after}\n${names}`
}

/** What makes a class from the values given to `css`. */
export function createClassMaker(state: CacheState, writer: ReturnType<typeof createRuleWriter>) {
  const { prefix, suffix, hasLabels, hasLayers, warnValue, insertedIds, registered, afters, held } =
    state
  const { insertClass } = writer
  const { page, sheet, insertedRules, animations, releasing, entries } = state
  const { removeAt } = writer

  /** The name of a class: the layer and `after` are part of the hash, so that the same styles in two layers, or after two classes, are two classes. */
  const nameClass = (
    layer: ClassLayer,
    merged: StyleObject,
    rules: readonly string[],
    after: string,
    found: ReturnType<typeof searchStyle>
  ): string => {
    const written = hasLabels ? readLabel(merged) : ''
    const label = toLabelPart(written)
    if (warnValue && label !== written) {
      const message = `The label "${written}" is "${label}" in the class name: a label may hold a-z, A-Z, 0-9, "_" and "-", so white space at its ends is trimmed and every other character becomes "-".`
      warnValue(message, message)
    }
    const hash = hashString(
      (hasLayers && layer === 'overrides' ? layer : '') +
        after +
        rules.join('') +
        readCompositionKey(found)
    )
    // Joined with no list made for the parts: the prefix is never empty (`createCache` checks it), the label may be.
    return (label ? `${prefix}-${label}` : prefix) + `-${hash}${suffix}`
  }

  /** `styles` merged, behind the label of the class. */
  const mergeLabelled = (label: string | undefined, styles: readonly StyleObject[]): StyleObject =>
    mergeStyles(label ? [{ label }, ...styles] : styles)

  /**
   * The composing values of `merged`, which is `styles` merged. With `carries`, the classes under this
   * one, what those values carry from them is merged in front of the styles, and `merged` is that.
   */
  const mergeCarried = (
    merged: StyleObject,
    label: string | undefined,
    styles: readonly StyleObject[],
    carries: string | undefined
  ): { merged: StyleObject; found: ReturnType<typeof searchStyle> } => {
    const found = searchStyle(merged)
    if (carries === undefined || found === undefined) return { merged, found }
    const carried = readCarried(found, carries, registered)
    if (carried.length === 0) return { merged, found }
    const again = mergeLabelled(label, [...carried, ...styles])
    return { merged: again, found: searchStyle(again) }
  }

  /** The merged style of `styles` (the label first) and the name of its class, compiled as `written` says; undefined when it has no rule. */
  const prepareClass = (
    layer: ClassLayer,
    label: string | undefined,
    after: string,
    styles: readonly StyleObject[],
    written: WrittenAs,
    carries: string | undefined
  ): { merged: StyleObject; className: string; isCarrying: boolean } | undefined => {
    if (styles.length === 0) return undefined
    const { merged, found } = mergeCarried(mergeLabelled(label, styles), label, styles, carries)
    const rules = compileStyleRules('&', finishStyle(merged, found), written.naming)
    if (rules.length === 0) return undefined
    const className = nameClass(layer, merged, rules, after, found)
    return { merged, className, isCarrying: hasCarry(found) }
  }

  /** The rules of the class `className` with the style `merged`, as `written` says; with the development checks, its values are checked first. */
  const compileClass = (
    className: string,
    merged: StyleObject,
    written: WrittenAs
  ): readonly string[] => {
    const style = finishStyle(merged, searchStyle(merged))
    if (warnValue) reportValues(warnValue, describeClass(className, readLabel(merged)), style)
    return compileStyleRules(`.${className}`, style, written.reported)
  }

  /** Registers the class `className` of the style `merged` for good, made after `after`, and writes it when it is not written. */
  const registerClass = (
    className: string,
    merged: StyleObject,
    layer: ClassLayer,
    after: string,
    written: WrittenAs
  ): void => {
    // A held class that is made here for good is held no more.
    if (held.size > 0) held.delete(className)
    registered.set(className, merged)
    rootLiveStyle(merged)
    if (after !== '') afters.set(className, after)
    // A class that is written already gets no rules: they are compiled only to be written, and
    // `insertClass` writes nothing for it. With the development checks they still are, for the check.
    if (warnValue || !insertedIds.has(className)) {
      insertClass(className, compileClass(className, merged, written), layer, written)
    }
  }

  /** The merge remembered under `key`, when each of its names still has the style it had then and its class is written. */
  const findMerge = (written: WrittenAs, key: string | undefined): MergeMemo | undefined => {
    if (key === undefined) return undefined
    const memo = written.merges.get(key)
    if (memo === undefined || !insertedIds.has(memo.className)) return undefined
    const { names, sources } = memo
    for (let index = 0; index < names.length; index++) {
      if (registered.get(names[index]) !== sources[index]) return undefined
    }
    return memo
  }

  /** Remembers the merge of the class strings `values` under `key`, with the styles its names have now; the oldest leaves past `MERGE_LIMIT`. */
  const rememberMerge = (
    written: WrittenAs,
    key: string,
    values: readonly string[],
    made: Omit<MergeMemo, 'names' | 'sources'>
  ): void => {
    const { merges } = written
    merges.delete(key)
    if (merges.size >= MERGE_LIMIT) merges.delete(merges.keys().next().value as string)
    const names = values.flatMap((value) => splitClassNames(value))
    merges.set(key, { ...made, names, sources: names.map((name) => registered.get(name)) })
  }

  /**
   * The class of the style objects `styles`, as `cssWith` makes it: merged, then named from `contents`
   * when equal contents were remembered, else compiled and named; then registered, as every call
   * registers its class. A class that was registered before the call (the contents, or others of the
   * same rules, came before) is remembered for these contents; one seen for the first time is not, so
   * that a style that never comes again costs no remembering.
   */
  const cssContents = (
    written: WrittenAs,
    contents: ContentMemo,
    { layer = 'components', label, after = '', carries }: ClassOptions,
    styles: readonly StyleObject[]
  ): string => {
    let merged = mergeLabelled(label, styles)
    let className = contents.find(layer, after, merged)
    // A class found for a style with no composing value is the class: nothing is searched. Else what is
    // carried, which is not in the style that was looked for, is merged in first.
    if (carries !== undefined && (className === undefined || contents.isComposed)) {
      merged = mergeCarried(merged, label, styles, carries).merged
      className = contents.find(layer, after, merged)
    }
    if (className === undefined) {
      const found = searchStyle(merged)
      const rules = compileStyleRules('&', finishStyle(merged, found), written.naming)
      className = rules.length === 0 ? '' : nameClass(layer, merged, rules, after, found)
      // Read once more, as data (a getter is never called): what is remembered is what was compiled.
      const stable =
        className === '' || registered.has(className) ? readStableStyle(merged) : undefined
      if (stable) contents.remember(layer, after, stable, className)
    }
    if (className !== '') registerClass(className, merged, layer, after, written)
    return className
  }

  const cssWith = (written: WrittenAs, options: ClassOptions, values: ClassValue[]): string => {
    const { layer = 'components', label, after = '', carries } = options
    // With the development checks every call is checked, so no merge is taken as remembered.
    const key = warnValue ? undefined : readMergeKey(values, layer, label, after)
    const memo = findMerge(written, key)
    if (memo) {
      registerClass(memo.className, memo.merged, layer, after, written)
      return memo.result
    }
    const { adopt } = written
    const report = createLeftOutReporter(warnValue, label)
    const { styles, rawClasses, sole } = sortClassValues(values, registered, adopt, report)
    // The class of an entry is its own unless a value of it has something to carry here.
    if (sole && after === '' && !(carries !== undefined && hasCarry(searchStyle(sole.style)))) {
      return [...rawClasses, sole.use(layer)].filter(Boolean).join(' ')
    }
    const prepared = prepareClass(layer, label, after, styles, written, carries)
    if (prepared === undefined) return rawClasses.join(' ')
    const { merged, className, isCarrying } = prepared
    registerClass(className, merged, layer, after, written)
    const result = [...rawClasses, className].join(' ')
    // A merge whose values carry is not remembered: what they carry depends on the classes under it.
    if (key !== undefined && !isCarrying) {
      rememberMerge(written, key, values as string[], { merged, className, result })
    }
    return result
  }

  /** `cssWith` with the memo of contents: style objects alone take `cssContents`, the rest `cssWith`. */
  const cssWithMemo = (written: WrittenAs, options: ClassOptions, values: ClassValue[]): string => {
    const styles = readPlainStyles(values)
    if (styles === undefined) return cssWith(written, options, values)
    return cssContents(written, written.contents as ContentMemo, options, styles)
  }

  /**
   * Registers and writes the held class `className`, or takes it over from the page when the page has
   * it. A class written by this cache is removed after the delay unless it is held by then.
   */
  const writeHeld = (
    className: string,
    merged: StyleObject,
    layer: ClassLayer,
    written: WrittenAs
  ): HeldEntry => {
    const rules = compileClass(className, merged, written)
    const isPage = insertedIds.has(className)
    const entry: HeldEntry = {
      count: 0,
      indexes: [],
      pageRules: isPage ? rules.length : undefined,
      hold: () => {
        let holder = held.get(className)
        if (holder === undefined) {
          // Made permanent meanwhile, or removed before this element held it.
          if (registered.has(className)) return () => undefined
          holder = writeHeld(className, merged, layer, written)
        }
        const current = holder
        current.count++
        let isReleased = false
        return () => {
          if (isReleased) return
          isReleased = true
          current.count--
          if (current.count === 0) scheduleRelease(className)
        }
      },
    }
    held.set(className, entry)
    registered.set(className, merged)
    insertClass(className, rules, layer, written, entry.indexes)
    if (!isPage) scheduleRelease(className)
    return entry
  }

  /** The rules of the page (the style elements of the engine) that name the class `className`, when there are `count` of them; else undefined. */
  const findPageRules = (className: string, count: number): CSSRule[] | undefined => {
    const escaped = className.replaceAll(/[^\w-]/g, String.raw`\$&`)
    const pattern = new RegExp(String.raw`\.${escaped}(?![\w-])`)
    const found: CSSRule[] = []
    for (const element of (page as Document).querySelectorAll<HTMLStyleElement>(
      createStyleSelector(prefix)
    )) {
      for (const rule of element.sheet?.cssRules ?? []) {
        if (pattern.test(rule.cssText)) found.push(rule)
      }
    }
    return found.length === count ? found : undefined
  }

  /** Removes a held class that nothing holds: its rules from the sheet, or from the page when they are the page's and can all be found; then the class is forgotten. Rules that cannot be found stay, and the class is permanent. */
  const removeHeld = (className: string, entry: HeldEntry): void => {
    held.delete(className)
    if (entry.pageRules === undefined) {
      for (let position = entry.indexes.length - 1; position >= 0; position--) {
        removeAt(sheet.remove as (index: number) => void, entry.indexes[position])
      }
    } else {
      const rules = findPageRules(className, entry.pageRules)
      if (rules === undefined) return
      rules.forEach(deleteCssRule)
    }
    registered.delete(className)
    insertedIds.delete(className)
    insertedRules.delete(className)
    animations.delete(className)
  }

  /** Removes each held class that waits for its removal and that nothing holds any more. */
  const flushReleases = (): void => {
    for (const className of releasing) {
      const entry = held.get(className)
      if (entry?.count === 0) removeHeld(className, entry)
    }
    releasing.clear()
  }

  /** Marks `className` for removal after the delay: one macrotask, so that a class let go and held again in the same task (a commit, a value that comes straight back) stays. */
  const scheduleRelease = (className: string): void => {
    releasing.add(className)
    if (releasing.size === 1) setTimeout(flushReleases, 0)
  }

  const cssHeld = (
    written: WrittenAs,
    options: Omit<ClassOptions, 'after'>,
    values: ClassValue[]
  ): HeldClass => {
    const { layer = 'components', label, carries } = options
    const { adopt } = written
    const report = createLeftOutReporter(warnValue, label)
    const { styles, rawClasses, sole } = sortClassValues(values, registered, adopt, report)
    if (sole || sheet.remove === undefined) {
      return { className: cssWith(written, options, values), hold: undefined }
    }
    const prepared = prepareClass(layer, label, '', styles, written, carries)
    if (prepared === undefined) return { className: rawClasses.join(' '), hold: undefined }
    const { merged, className: name } = prepared
    rootLiveStyle(merged)
    const className = [...rawClasses, name].join(' ')
    let entry = held.get(name)
    if (entry === undefined) {
      // A class that is registered and not held is permanent.
      if (registered.has(name)) return { className, hold: undefined }
      entry = writeHeld(name, merged, layer, written)
    }
    return { className, hold: entry.hold }
  }

  const createEntry = (style: WebStyleObject, written: WrittenAs): SheetEntry => {
    const merged = mergeStyles([style as StyleObject])
    const found = searchStyle(merged)
    const finished = finishStyle(merged, found)
    const rules = compileStyleRules('&', finished, written.naming)
    const names: Partial<Record<EntryRole, string>> = {}
    const getRoleName = (role: EntryRole): string => {
      names[role] ??= rules.length === 0 ? '' : nameClass(role, merged, rules, '', found)
      return names[role]
    }
    const source: EntrySource = {
      style: merged,
      cache: state.readCache(),
      use(role) {
        const name = getRoleName(role)
        // The class of an entry is permanent, also when the same style was held.
        if (held.size > 0) held.delete(name)
        // Used on its own, the entry is a class on an element that the engine cannot see.
        rootLiveStyle(merged)
        if (name !== '' && !registered.has(name)) {
          registered.set(name, merged)
          insertClass(name, compileClass(name, merged, written), role, written)
        }
        return name
      },
      // The text has the prefixed forms that the class writes; the name was made without them.
      readStyles: () =>
        toEntryStyles(
          written.hasVendorPrefixes ? compileStyleRules('&', finished, written.plain) : rules
        ),
    }
    const entry = createSheetEntry(getRoleName('components'), source)
    entries.set(getRoleName('components'), entry)
    return entry
  }

  // The entry of this cache made for each entry of another cache, by what that cache gave its entry.
  const adopted = new WeakMap<EntrySource, SheetEntry>()
  const adoptEntry = (entry: SheetEntry, written: WrittenAs): SheetEntry => {
    const source = readEntrySource(entry)
    if (source === undefined || source.cache === state.readCache()) return entry
    let made = adopted.get(source)
    if (made === undefined) {
      made = createEntry(source.style as WebStyleObject, written)
      adopted.set(source, made)
    }
    return made
  }

  return { cssWith, cssWithMemo, cssHeld, createEntry, adoptEntry }
}
