import { isPlainObject } from './isPlainObject'
import { createPropertyRule, type RegisteredSyntax } from './registered'
import { readAsIsKeys, readUnitKeys } from './tokenOptions'
import {
  MODES_KEY,
  readMark,
  readThemeModes,
  toCurrentMode,
  toModeEntries,
  type CurrentMode,
} from './tokenMode'

/**
 * How a token is written: `variable` (a custom property, the default), `fallback` (a custom property
 * with the base value as the fallback of `var()`), `val` (the real value in the rules) or `asIs` (a
 * real value the engine never writes: breakpoints, settings, functions). `reference`, `inline` and
 * `raw` are the old names of `fallback`, `val` and `asIs`.
 */
export type TokenMode =
  | 'variable'
  | 'fallback'
  | 'val'
  | 'asIs'
  /** @deprecated The old name of `'fallback'`; it works until 1.0. */
  | 'reference'
  /** @deprecated The old name of `'val'`; it works until 1.0. */
  | 'inline'
  /** @deprecated The old name of `'asIs'`; it works until 1.0. */
  | 'raw'

/** The options of `createTokens`: how the variables of a theme are named, and which values are tokens. */
export interface TokenOptions {
  /** Put before every variable name, e.g. 'ds' gives --ds-palette-primary. */
  prefix?: string
  /**
   * Top-level theme keys that stay real values and get no variable: the same as mode `asIs`. Default ['breakpoints', 'components'].
   * @deprecated Give the path the mode `asIs` in `$modes` of the theme (`defineTheme`, or `asIs()` in it), or in `modes`. It works until 1.0.
   */
  rawKeys?: readonly string[]
  /**
   * Top-level theme keys whose numbers are lengths, declared with px. Default ['space', 'sizes', 'radii', 'fontSizes', 'borderWidths'].
   * @deprecated Write a length with `px()` or `rem()` where it is. It works until 0.19, which removes it.
   */
  lengthKeys?: readonly string[]
  /**
   * Theme paths whose numbers are durations, declared in ms (0 is `0ms`): the path itself or anything under it.
   * Default ['motion.duration'], so `var()` of a number token there is a valid duration.
   * @deprecated Write a duration with `ms()` where it is. It works until 0.19, which removes it.
   */
  timeKeys?: readonly string[]
  /**
   * The mode of a token, by dotted theme path ('zIndex', 'transitions.duration', 'palette.primary'), or
   * by a pattern in which `*` stands for any one key ('typography.*.fontSize'). The longest path wins, an
   * exact path before a pattern of the same length and a pattern with fewer `*` before one with more,
   * and an entry of the theme's own `$modes` beats an entry here on the same path, which beats
   * `rawKeys`. Default mode: `variable`.
   */
  modes?: Readonly<Record<string, TokenMode>>
  /**
   * The tokens that are registered custom properties (an `@property` rule), by dotted theme path, found
   * like `modes` (the most specific path wins; a top-level key registers everything under it). `true`
   * infers the syntax from the base theme value, otherwise it is one of the syntaxes. A registered
   * variable has a type, so a `transition` on it animates a theme switch. Only variable and reference
   * tokens have a variable to register.
   */
  registered?: Readonly<Record<string, RegisteredSyntax | true>>
}

/** `T` with every key optional, at every depth; a function is kept as it is. */
export type DeepPartial<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? DeepPartialObject<T>
    : T

/**
 * What `DeepPartial` is of an object: every key optional, at every depth. A name of its own, so that a
 * declaration file writes `DeepPartialObject<Theme>` and not the members `Theme` has when a package is
 * built: what an app merges into `Theme` or registers reaches it.
 */
export type DeepPartialObject<T> = {
  [K in keyof T]?: K extends typeof MODES_KEY
    ? { [Path in keyof T[K]]?: T[K][Path] | TokenMode }
    : DeepPartial<T[K]>
}

/** What `createTokens` makes of a theme: its references, its declarations, and the views of other themes of its shape. */
export interface Tokens<T> {
  /** The theme's shape, with var(--name) in place of each variable token, var(--name, value) for a reference, and the real value for the rest. */
  refs: T
  /** The variable declarations of `theme`, which may be a partial theme: only the variable and reference tokens it has. */
  declare(theme: DeepPartial<T>): Record<string, string>
  /** The parts of `theme` that keep their real value (`asIs` or `val`) and get no variable, by dotted path. */
  readKept(theme: DeepPartial<T>): Record<string, unknown>
  /** The shape of `realTheme` like `refs`: the same references (a fallback is the base value), the real values of `realTheme` for the rest. */
  createView(realTheme: T): T
  /** The names of the variables of the base theme under these dotted paths (a top-level key or a deeper path). */
  findNames(paths: readonly string[]): string[]
  /** The `@property` rule of each registered variable of the base theme, by variable name. */
  registrations: Readonly<Record<string, string>>
}

/** The keywords that every CSS property takes, which a custom property takes as itself rather than as a value. */
const CSS_WIDE_KEYWORDS = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer'])

/** What is told about a token whose value is a CSS-wide keyword: its dotted path, the keyword, and its variable. */
export type KeywordReport = (path: string, keyword: string, name: string) => void

const DEFAULT_RAW_KEYS = ['breakpoints', 'components']
const DEFAULT_TIME_KEYS = ['motion.duration']
const DEFAULT_LENGTH_KEYS = ['space', 'sizes', 'radii', 'fontSizes', 'borderWidths']

/** Whether `value` is a string or a number, the values that get a variable. */
function isLeaf(value: unknown): value is string | number {
  return typeof value === 'string' || typeof value === 'number'
}

/** Whether every character of `key` is a lowercase letter, a digit, `_` or `-`: a part of a name as it is. */
function isSegment(key: string): boolean {
  for (let index = 0; index < key.length; index++) {
    const code = key.codePointAt(index) as number
    const isKept =
      (code >= 97 && code <= 122) || (code >= 48 && code <= 57) || code === 95 || code === 45
    if (!isKept) return false
  }
  return true
}

/** A theme key as one part of a variable name. */
function toSegment(key: string): string {
  // Such a key has nothing to rewrite: no capital to split before, nothing to lower or to replace.
  if (isSegment(key)) return key
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
}

/** A token that is declared: its variable name, its dotted theme path and its value. */
interface Declared {
  name: string
  path: string
  value: string
  /** The value in the theme: a number stays a number. */
  source: string | number
  /** Whether the value is a number of a length key, which `value` writes in px. */
  isLength: boolean
}

/** The value of the longest dotted path in `entries` that `path` starts with, or undefined. */
function findByPath<V>(entries: ReadonlyMap<string, V>, path: readonly string[]): V | undefined {
  // No entry has any path: there is nothing to join and look up.
  if (entries.size === 0) return undefined
  for (let length = path.length; length > 0; length--) {
    const value = entries.get(path.slice(0, length).join('.'))
    if (value !== undefined) return value
  }
  return undefined
}

/** Whether the dotted path `pattern`, split, with `*` for any one key, is `path`. */
function matchesPattern(pattern: readonly string[], path: readonly string[]): boolean {
  return (
    pattern.length === path.length &&
    pattern.every((part, index) => part === '*' || part === path[index])
  )
}

/** The modes of one source (the options' `modes`, or the `$modes` of a theme), looked up by dotted path. */
interface ModeTable {
  /** The mode of each path, by dotted path. */
  readonly modes: ReadonlyMap<string, CurrentMode>
  /** The entries with a `*` in their path, the fewest `*` first: the more specific pattern wins. */
  readonly patterns: readonly (readonly [string[], CurrentMode])[]
  /** The dotted paths above each path: 'a.b.c' gives 'a' and 'a.b' (with a `*` as it is written). */
  readonly parents: ReadonlySet<string>
  /** The paths of `parents` that have a `*`, split. */
  readonly patternParents: readonly string[][]
}

/** The table of `modes`. */
function createModeTable(modes: ReadonlyMap<string, CurrentMode>): ModeTable {
  const patterns = [...modes]
    .map(([key, mode]): [string[], CurrentMode] => [key.split('.'), mode])
    .filter(([parts]) => parts.includes('*'))
    .sort(
      ([first], [second]) =>
        first.filter((part) => part === '*').length - second.filter((part) => part === '*').length
    )
  const parents = new Set<string>()
  for (const key of modes.keys()) {
    let index = key.indexOf('.')
    while (index !== -1) {
      parents.add(key.slice(0, index))
      index = key.indexOf('.', index + 1)
    }
  }
  const patternParents = [...parents]
    .map((parent) => parent.split('.'))
    .filter((parts) => parts.includes('*'))
  return { modes, patterns, parents, patternParents }
}

/** The mode that `table` gives `start` (the dotted `key`): the exact path, else the first pattern it matches. */
function readEntry(
  table: ModeTable,
  key: string,
  start: readonly string[]
): CurrentMode | undefined {
  return table.modes.get(key) ?? table.patterns.find(([parts]) => matchesPattern(parts, start))?.[1]
}

/** Whether `table` has a path below `path` (dotted `key`), a pattern that matches one included. */
function hasPathBelow(table: ModeTable, key: string, path: readonly string[]): boolean {
  return table.parents.has(key) || table.patternParents.some((parts) => matchesPattern(parts, path))
}

/** Whether `node` has the dotted `path` (a key, a deeper path; `*` stands for any one key). */
function hasPath(node: unknown, path: readonly string[]): boolean {
  if (path.length === 0) return true
  if (typeof node !== 'object' || node === null) return false
  const [first, ...rest] = path
  const values = first === '*' ? Object.values(node) : [(node as Record<string, unknown>)[first]]
  return values.some((value) => value !== undefined && hasPath(value, rest))
}

/** The paths of `paths` (dotted, `*` for any one key) that `theme` does not have: an option given for them does nothing. */
export function findMissingPaths(theme: object, paths: Iterable<string>): string[] {
  return [...paths].filter((path) => !hasPath(theme, path.split('.')))
}

/** The CSS-wide keyword that `value` is, in lowercase, white space around it left out; undefined for any other value. */
function readCssWideKeyword(value: string): string | undefined {
  const word = value.trim().toLowerCase()
  return CSS_WIDE_KEYWORDS.has(word) ? word : undefined
}

/** Whether `value` is a CSS-wide keyword: a variable could not carry it. */
function isKeyword(value: unknown): value is string {
  return typeof value === 'string' && readCssWideKeyword(value) !== undefined
}

/** What is told about a mark found in a theme that did not go through `defineTheme`: its dotted path and its mode. */
export type MarkReport = (path: string, mode: CurrentMode) => void

/** What is told about a bare number that `lengthKeys` or `timeKeys` gives a unit: its dotted path, the number, and which option it is. */
export type BareNumberReport = (path: string, value: number, option: keyof TokenOptions) => void

/**
 * Turns a theme into variable references and the declarations that give them values. A token takes its
 * mode from the longest path that the `$modes` of the theme (`defineTheme` writes it) or `modes` gives
 * it, a `$modes` entry before a `modes` entry on the same path, else from `rawKeys`, else it is a
 * variable. A theme other than `theme` (a partial theme given to `declare`, a real theme given to
 * `createView`) adds its own `$modes` to those of `theme`, path by path. `$modes` is data, not a token:
 * it is never walked, and `refs` holds it as it is. A mark in a theme (`variable()`, `fallback()`,
 * `val()`, `asIs()`) that `defineTheme` has not turned into `$modes` is ignored, and `reportMark` is told.
 * A token whose value is a CSS-wide keyword (`inherit`, `initial`, `unset`, `revert`, `revert-layer`)
 * is never a variable: it is written as itself, and `reportKeyword`, the development check of an engine,
 * is told when its mode was asked for (`variable` or `fallback`, by `$modes` or `modes`).
 */
export function createTokens<T extends object>(
  theme: T,
  options: TokenOptions = {},
  reportKeyword?: KeywordReport,
  reportMark?: MarkReport,
  reportBare?: BareNumberReport
): Tokens<T> {
  const { prefix = '' } = options
  const { lengthKeys = DEFAULT_LENGTH_KEYS, timeKeys = DEFAULT_TIME_KEYS } = readUnitKeys(options)
  const asIsKeys = readAsIsKeys(options) ?? DEFAULT_RAW_KEYS
  const configured = createModeTable(
    new Map(
      Object.entries(options.modes ?? {}).map(([key, mode]): [string, CurrentMode] => [
        key,
        toCurrentMode(mode),
      ])
    )
  )
  const registered = new Map(Object.entries(options.registered ?? {}))

  const baseModes = readThemeModes(theme)
  const baseEntries = toModeEntries(baseModes)
  const baseTable = createModeTable(new Map(baseEntries))
  // The tables of the other themes that were walked, by their `$modes` object: the base's entries, then their own.
  const joined = new WeakMap<object, ModeTable>()

  /** The table of the `$modes` that apply to `root`, a theme walked from its top: its own over the base theme's. */
  const readTable = (root: unknown): ModeTable => {
    const given = readThemeModes(root)
    if (given === undefined || given === baseModes) return baseTable
    let table = joined.get(given)
    if (table === undefined) {
      table = createModeTable(new Map([...baseEntries, ...toModeEntries(given)]))
      joined.set(given, table)
    }
    return table
  }

  const toName = (path: readonly string[]) =>
    `--${[prefix, ...path.map(toSegment)].filter(Boolean).join('-')}`

  /** The mode that `$modes` (`own`) or `modes` gives `path`: the longest path wins, `$modes` before `modes` on one path, an exact path before a pattern. */
  const readExplicit = (path: readonly string[], own: ModeTable): CurrentMode | undefined => {
    // Nothing is given: there is nothing to look up.
    if (own.modes.size === 0 && configured.modes.size === 0) return undefined
    for (let length = path.length; length >= 0; length--) {
      const start = path.slice(0, length)
      const key = start.join('.')
      // The root, the empty path, has `$modes` only.
      const inherited = length === 0 ? undefined : readEntry(configured, key, start)
      const mode = readEntry(own, key, start) ?? inherited
      if (mode !== undefined) return mode
    }
    return undefined
  }

  /** The mode of the token at `path`: `readExplicit`, else `asIs` for a key of `rawKeys`, else variable. */
  const readMode = (path: readonly string[], own: ModeTable): CurrentMode =>
    readExplicit(path, own) ?? (asIsKeys.includes(path[0]) ? 'asIs' : 'variable')

  /** Whether everything under the node at `path` keeps its real value: one mode that writes no variable, and no mode given deeper down. */
  const isKept = (path: readonly string[], own: ModeTable): boolean => {
    const mode = readMode(path, own)
    if (mode !== 'asIs' && mode !== 'val') return false
    const key = path.join('.')
    return !hasPathBelow(own, key, path) && !hasPathBelow(configured, key, path)
  }

  /** Whether `value` is a number under a length key: it is a length, written in px unless it is 0. */
  const isLengthValue = (path: readonly string[], value: string | number): boolean =>
    typeof value === 'number' && lengthKeys.includes(path[0])

  /** Whether `value` is a number at or under a time key: it is a duration, written in ms, 0 too. */
  const isTimeValue = (path: readonly string[], value: string | number): boolean => {
    if (typeof value !== 'number') return false
    const joined = path.join('.')
    return timeKeys.some((key) => joined === key || joined.startsWith(`${key}.`))
  }

  /** The value a variable at `path` holds: a number under a length key is in px, one under a time key in ms. */
  const toDeclared = (path: readonly string[], value: string | number): string => {
    if (isTimeValue(path, value)) return `${value}ms`
    return isLengthValue(path, value) && value !== 0 ? `${value}px` : String(value)
  }

  // The objects of the walk under way, from the theme down: one met again is a cycle, and is not walked.
  const ancestors = new Set<unknown>()

  /** Tells `reportMark` of the mark `node` has, if any: it is not read. */
  const noteMark = (node: unknown, path: readonly string[]): void => {
    if (reportMark === undefined) return
    const mark = readMark(node)
    if (mark !== undefined) reportMark(path.join('.'), mark)
  }

  /** Whether the member `key` of the container at `path` is the `$modes` of the theme: data, not a token. */
  const isModesKey = (path: readonly string[], key: string): boolean =>
    path.length === 0 && key === MODES_KEY

  /** Declares the leaf `node` at `path` if its mode writes a variable; a keyword is written as itself, and told about if a mode was asked for it. */
  const collectLeaf = (
    node: string | number,
    path: string[],
    found: Declared[],
    own: ModeTable
  ) => {
    const mode = readMode(path, own)
    if (mode !== 'variable' && mode !== 'fallback') return
    const name = toName(path)
    if (isKeyword(node)) {
      if (reportKeyword !== undefined && readExplicit(path, own) !== undefined) {
        reportKeyword(path.join('.'), node.trim().toLowerCase(), name)
      }
      return
    }
    if (reportBare !== undefined && typeof node === 'number') {
      if (isTimeValue(path, node)) reportBare(path.join('.'), node, 'timeKeys')
      else if (isLengthValue(path, node) && node !== 0)
        reportBare(path.join('.'), node, 'lengthKeys')
    }
    found.push({
      name,
      path: path.join('.'),
      value: toDeclared(path, node),
      source: node,
      isLength: isLengthValue(path, node),
    })
  }

  /** Walks the items of the array `node`, each at its index. */
  const collectArray = (node: unknown[], path: string[], found: Declared[], own: ModeTable) => {
    ancestors.add(node)
    node.forEach((item, index) => collect(item, [...path, String(index)], found, own))
    ancestors.delete(node)
  }

  /** Walks the members of the object `node`, but for the `$modes` of the theme. */
  const collectObject = (node: object, path: string[], found: Declared[], own: ModeTable) => {
    ancestors.add(node)
    for (const [key, value] of Object.entries(node)) {
      if (!isModesKey(path, key)) collect(value, [...path, key], found, own)
    }
    ancestors.delete(node)
  }

  const collect = (node: unknown, path: string[], found: Declared[], own: ModeTable): void => {
    if (ancestors.has(node)) return
    noteMark(node, path)
    if (path.length > 0 && isKept(path, own)) {
      keptSink?.set(path.join('.'), node)
      return
    }
    if (Array.isArray(node)) collectArray(node, path, found, own)
    else if (isPlainObject(node)) collectObject(node, path, found, own)
    else if (isLeaf(node)) collectLeaf(node, path, found, own)
  }

  // Where the walk of `readKept` puts the parts that keep their value.
  let keptSink: Map<string, unknown> | undefined

  const list = (partial: unknown): Declared[] => {
    const found: Declared[] = []
    collect(partial, [], found, readTable(partial))
    return found
  }

  const declare = (partial: unknown): Record<string, string> =>
    Object.fromEntries(list(partial).map(({ name, value }) => [name, value]))

  const readKept = (partial: unknown): Record<string, unknown> => {
    keptSink = new Map()
    list(partial)
    const found = Object.fromEntries(keptSink)
    keptSink = undefined
    return found
  }

  // The fallback of a reference is the value in the base theme.
  const baseTokens = list(theme)
  const baseDeclarations = Object.fromEntries(baseTokens.map(({ name, value }) => [name, value]))

  // The `@property` rule of each registered variable of the base theme.
  const registrations: Record<string, string> = {}
  for (const token of baseTokens) {
    const syntax = findByPath(registered, token.path.split('.'))
    if (syntax === undefined) continue
    registrations[token.name] = createPropertyRule(token, syntax)
  }

  const toRef = (
    path: readonly string[],
    node: string | number,
    own: ModeTable
  ): string | number => {
    const mode = readMode(path, own)
    const name = toName(path)
    if ((mode !== 'variable' && mode !== 'fallback') || isKeyword(node)) return node
    if (mode === 'variable') return `var(${name})`
    const fallback = baseDeclarations[name]
    const fallbackText = fallback === undefined ? '' : `, ${fallback}`
    return `var(${name}${fallbackText})`
  }

  const toRefs = (node: unknown, path: string[], own: ModeTable): unknown => {
    if (ancestors.has(node)) return node
    noteMark(node, path)
    if (path.length > 0 && isKept(path, own)) return node
    if (Array.isArray(node)) {
      ancestors.add(node)
      const mapped = node.map((item, index) => toRefs(item, [...path, String(index)], own))
      ancestors.delete(node)
      return mapped
    }
    if (isPlainObject(node)) {
      ancestors.add(node)
      const mapped = Object.fromEntries(
        Object.entries(node).map(([key, value]) => [
          key,
          isModesKey(path, key) ? value : toRefs(value, [...path, key], own),
        ])
      )
      ancestors.delete(node)
      return mapped
    }
    return isLeaf(node) ? toRef(path, node, own) : node
  }

  return {
    refs: toRefs(theme, [], baseTable) as T,
    declare,
    readKept,
    registrations,
    createView: (realTheme) => toRefs(realTheme, [], readTable(realTheme)) as T,
    findNames: (wanted) =>
      baseTokens
        .filter(({ path }) => wanted.some((one) => path === one || path.startsWith(`${one}.`)))
        .map(({ name }) => name),
  }
}
