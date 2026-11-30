import { createPropertyRule, type RegisteredSyntax } from './registered'
import {
  createTokenMemory,
  hasMarkBelow,
  learnMark,
  toCurrentMode,
  type CurrentMode,
  type TokenMemory,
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
   * @deprecated Mark the object with `asIs()`, or give its path the mode `asIs` in `modes`. It works until 1.0.
   */
  rawKeys?: readonly string[]
  /** Top-level theme keys whose numbers are lengths, declared with px. Default ['space', 'sizes', 'radii', 'fontSizes', 'borderWidths']. */
  lengthKeys?: readonly string[]
  /**
   * The mode of a token, by dotted theme path ('zIndex', 'transitions.duration', 'palette.primary'), or
   * by a pattern in which `*` stands for any one key ('typography.*.fontSize'). The longest path wins, an
   * exact path before a pattern of the same length and a pattern with fewer `*` before one with more,
   * and an entry beats a mark on the same path, which beats `rawKeys`. Default mode: `variable`.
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
export type DeepPartialObject<T> = { [K in keyof T]?: DeepPartial<T[K]> }

/** What `createTokens` makes of a theme: its references, its declarations, and the views of other themes of its shape. */
export interface Tokens<T> {
  /** The theme's shape, with var(--name) in place of each variable token, var(--name, value) for a reference, and the real value for the rest. */
  refs: T
  /** The variable declarations of `theme`, which may be a partial theme: only the variable and reference tokens it has. */
  declare(theme: DeepPartial<T>): Record<string, string>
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
const DEFAULT_LENGTH_KEYS = ['space', 'sizes', 'radii', 'fontSizes', 'borderWidths']

/** Whether `value` is an object made by a literal, not a class instance. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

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

/** The `modes` entries with a `*` in their path, the fewest `*` first: the more specific pattern wins. */
function collectPatterns(modes: ReadonlyMap<string, CurrentMode>): [string[], CurrentMode][] {
  return [...modes]
    .map(([key, mode]): [string[], CurrentMode] => [key.split('.'), mode])
    .filter(([parts]) => parts.includes('*'))
    .sort(
      ([first], [second]) =>
        first.filter((part) => part === '*').length - second.filter((part) => part === '*').length
    )
}

/** The dotted paths above each key of `modes`: 'a.b.c' gives 'a' and 'a.b' (with a `*` as it is written). */
function collectParents(modes: ReadonlyMap<string, CurrentMode>): Set<string> {
  const parents = new Set<string>()
  for (const key of modes.keys()) {
    let index = key.indexOf('.')
    while (index !== -1) {
      parents.add(key.slice(0, index))
      index = key.indexOf('.', index + 1)
    }
  }
  return parents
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

/**
 * Turns a theme into variable references and the declarations that give them values. A token takes its
 * mode from the longest path that `modes` or a mark in a theme (`variable()`, `fallback()`, `val()`,
 * `asIs()`) gives it, a `modes` entry before a mark on the same path, else from `rawKeys`, else it is a
 * variable. `memory` keeps the marks seen, so a theme without them reads the modes the engine learned.
 * A token whose value is a CSS-wide keyword (`inherit`, `initial`, `unset`, `revert`, `revert-layer`)
 * is never a variable: it is written as itself, and `reportKeyword`, the development check of an engine,
 * is told when its mode was asked for (`variable` or `fallback`, by `modes` or a mark).
 */
export function createTokens<T extends object>(
  theme: T,
  options: TokenOptions = {},
  reportKeyword?: KeywordReport,
  memory: TokenMemory = createTokenMemory()
): Tokens<T> {
  const { prefix = '', rawKeys = DEFAULT_RAW_KEYS, lengthKeys = DEFAULT_LENGTH_KEYS } = options
  const modes = new Map(
    Object.entries(options.modes ?? {}).map(([key, mode]): [string, CurrentMode] => [
      key,
      toCurrentMode(mode),
    ])
  )
  const { marks } = memory
  const registered = new Map(Object.entries(options.registered ?? {}))
  const parents = collectParents(modes)
  const patterns = collectPatterns(modes)
  const patternParents = [...parents]
    .map((parent) => parent.split('.'))
    .filter((parts) => parts.includes('*'))

  const toName = (path: readonly string[]) =>
    `--${[prefix, ...path.map(toSegment)].filter(Boolean).join('-')}`

  /** The mode that `modes` or a mark gives `path`: the longest path wins, `modes` before a mark on one path, an exact path before a pattern. */
  const readExplicit = (path: readonly string[]): CurrentMode | undefined => {
    // Nothing is configured or marked: there is nothing to look up.
    if (modes.size === 0 && marks.size === 0) return undefined
    for (let length = path.length; length >= 0; length--) {
      const start = path.slice(0, length)
      const key = start.join('.')
      const configured =
        length === 0
          ? undefined
          : (modes.get(key) ?? patterns.find(([parts]) => matchesPattern(parts, start))?.[1])
      const mode = configured ?? marks.get(key)
      if (mode !== undefined) return mode
    }
    return undefined
  }

  /** The mode of the token at `path`: `readExplicit`, else `asIs` for a key of `rawKeys`, else variable. */
  const readMode = (path: readonly string[]): CurrentMode =>
    readExplicit(path) ?? (rawKeys.includes(path[0]) ? 'asIs' : 'variable')

  /** Whether everything under `node`, at `path`, keeps its real value: one mode that writes no variable, and no mode given deeper down. */
  const isKept = (path: readonly string[], node: unknown): boolean => {
    const mode = readMode(path)
    if (mode !== 'asIs' && mode !== 'val') return false
    const key = path.join('.')
    const hasDeeper =
      parents.has(key) ||
      memory.parents.has(key) ||
      patternParents.some((parts) => matchesPattern(parts, path)) ||
      hasMarkBelow(node)
    return !hasDeeper
  }

  /** Whether `value` is a number under a length key: it is a length, written in px unless it is 0. */
  const isLengthValue = (path: readonly string[], value: string | number): boolean =>
    typeof value === 'number' && lengthKeys.includes(path[0])

  /** The value a variable at `path` holds: a number under a length key is in px. */
  const toDeclared = (path: readonly string[], value: string | number): string =>
    isLengthValue(path, value) && value !== 0 ? `${value}px` : String(value)

  // The objects of the walk under way, from the theme down: one met again is a cycle, and is not walked.
  const ancestors = new Set<unknown>()

  const collect = (node: unknown, path: string[], found: Declared[]): void => {
    if (ancestors.has(node)) return
    learnMark(memory, path, node)
    if (path.length > 0 && isKept(path, node)) return
    if (Array.isArray(node)) {
      ancestors.add(node)
      node.forEach((item, index) => collect(item, [...path, String(index)], found))
      ancestors.delete(node)
    } else if (isPlainObject(node)) {
      ancestors.add(node)
      for (const [key, value] of Object.entries(node)) collect(value, [...path, key], found)
      ancestors.delete(node)
    } else if (isLeaf(node)) {
      const mode = readMode(path)
      if (mode === 'variable' || mode === 'fallback') {
        const name = toName(path)
        // A keyword is written as itself; a mode asked for it is told about.
        if (isKeyword(node)) {
          if (reportKeyword !== undefined && readExplicit(path) !== undefined) {
            reportKeyword(path.join('.'), node.trim().toLowerCase(), name)
          }
          return
        }
        found.push({
          name,
          path: path.join('.'),
          value: toDeclared(path, node),
          source: node,
          isLength: isLengthValue(path, node),
        })
      }
    }
  }

  const list = (partial: unknown): Declared[] => {
    const found: Declared[] = []
    collect(partial, [], found)
    return found
  }

  const declare = (partial: unknown): Record<string, string> =>
    Object.fromEntries(list(partial).map(({ name, value }) => [name, value]))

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

  const toRef = (path: readonly string[], node: string | number): string | number => {
    const mode = readMode(path)
    const name = toName(path)
    if ((mode !== 'variable' && mode !== 'fallback') || isKeyword(node)) return node
    if (mode === 'variable') return `var(${name})`
    const fallback = baseDeclarations[name]
    const fallbackText = fallback === undefined ? '' : `, ${fallback}`
    return `var(${name}${fallbackText})`
  }

  const toRefs = (node: unknown, path: string[]): unknown => {
    if (ancestors.has(node)) return node
    learnMark(memory, path, node)
    if (path.length > 0 && isKept(path, node)) return node
    if (Array.isArray(node)) {
      ancestors.add(node)
      const mapped = node.map((item, index) => toRefs(item, [...path, String(index)]))
      ancestors.delete(node)
      return mapped
    }
    if (isPlainObject(node)) {
      ancestors.add(node)
      const mapped = Object.fromEntries(
        Object.entries(node).map(([key, value]) => [key, toRefs(value, [...path, key])])
      )
      ancestors.delete(node)
      return mapped
    }
    return isLeaf(node) ? toRef(path, node) : node
  }

  return {
    refs: toRefs(theme, []) as T,
    declare,
    registrations,
    createView: (realTheme) => toRefs(realTheme, []) as T,
    findNames: (wanted) =>
      baseTokens
        .filter(({ path }) => wanted.some((one) => path === one || path.startsWith(`${one}.`)))
        .map(({ name }) => name),
  }
}
