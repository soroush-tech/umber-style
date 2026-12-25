import { createReferenceGuard, createWarner, isDevelopment } from '../dev'
import {
  type BareNumberReport,
  findMissingPaths,
  isModeName,
  type KeywordReport,
  type MarkReport,
  MODES_KEY,
  readThemeModes,
  readUnitKeys,
} from '../theme'
import type { Cache } from '../cache'
import type { EngineOptions, StyleResult } from '../types'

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
export function checkStyleResult(prefix: string, label: string, result: unknown): StyleResult {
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
  'speedy',
  'nonce',
] as const

/** Warns, once for each message, about the options of `CACHE_OPTIONS` given to an engine that was given a cache too. */
function warnIgnoredOptions(options: EngineOptions, warn: (key: string, message: string) => void) {
  const ignored: string[] = CACHE_OPTIONS.filter((name) => options[name] !== undefined)
  // The engine sets `hasStyleMemo` on the cache it is given: only a cache with no `setStyleMemo` ignores it.
  if (options.hasStyleMemo !== undefined && options.cache?.setStyleMemo === undefined) {
    ignored.push('hasStyleMemo')
  }
  if (ignored.length === 0) return
  const message = `The engine was given a cache and the options ${ignored.join(', ')}, which the cache decides: they are ignored. Give them to createCache, or leave out the cache.`
  warn(message, message)
}

/** Warns, once for each message, about each path of `modes`, `registered` and `alwaysDeclare` that `theme` does not have. */
export function warnMissingPaths(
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
export function warnThemeModes(theme: object, warn: (key: string, message: string) => void): void {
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

/** What the checks tell about the tokens of a theme: all `undefined` without the checks. */
export interface TokenReports {
  keyword: KeywordReport | undefined
  mark: MarkReport | undefined
  bare: BareNumberReport | undefined
}

/** A dotted theme path as code writes it: `space.1` is `space[1]`. */
function toCodePath(path: string): string {
  return path.replace(/\.(\d+)(?=\.|$)/g, '[$1]')
}

/**
 * What the checks tell about the tokens of a theme, once for each path (the warner keeps the keys):
 * a CSS-wide keyword that a mode was asked for (a variable takes it as itself), a mark of a theme that
 * did not go through `defineTheme` (it is ignored), and a bare number under a length or a time key,
 * which gets `px` or `ms` until 1.0 removes both options.
 */
export function createTokenReports(
  isChecked: boolean,
  warn: (key: string, message: string) => void
): TokenReports {
  if (!isChecked) return { keyword: undefined, mark: undefined, bare: undefined }
  return {
    keyword: (path, keyword, name) => {
      const message = `The token "${path}" is the CSS-wide keyword ${keyword}, which a variable takes as itself (${name}: ${keyword} would make var(${name}) the value of ${name} on the parent), so it is written as itself and gets no variable: the mode variable or fallback that $modes or modes gave it does nothing. Leave the mode out, or use val.`
      warn(`keyword:${path}`, message)
    },
    mark: (path, mode) => {
      const where = path === '' ? 'the theme' : `"${path}"`
      const message = `${where} is marked ${mode} (a mark of val(), asIs(), fallback() or variable()), but the theme did not go through defineTheme, so the mark is ignored. Call defineTheme on the theme, or give the path its mode in $modes.`
      warn(`mark:${path}`, message)
    },
    bare: (path, value, option) => {
      const unit = option === 'lengthKeys' ? 'px' : 'ms'
      const message = `the number ${value} at ${toCodePath(path)} gets ${unit} from ${option}, which will be removed in 1.0; write ${unit}(${value})`
      warn(`bare:${path}`, message)
    },
  }
}

/** The options objects already warned about by `warnDeprecatedKeys`: the engines that a cache provider makes for each render share them. */
const deprecatedWarned = new WeakSet<object>()

/** Warns, once for each options object, that `lengthKeys` or `timeKeys` is given: both are removed in 1.0. */
export function warnDeprecatedKeys(
  options: object,
  warn: (key: string, message: string) => void
): void {
  if (deprecatedWarned.has(options)) return
  deprecatedWarned.add(options)
  const { lengthKeys, timeKeys } = readUnitKeys(options)
  if (lengthKeys !== undefined) {
    const message =
      'lengthKeys is deprecated and will be removed in 1.0; write lengths with px() and rem()'
    warn(message, message)
  }
  if (timeKeys !== undefined) {
    const message = 'timeKeys is deprecated and will be removed in 1.0; write durations with ms()'
    warn(message, message)
  }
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
export function createEngineChecks(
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
