import { createReferenceGuard, createWarner, isDevelopment } from '../dev'
import { findMissingPaths, isModeName, MODES_KEY, readThemeModes } from '../theme'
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
  'hasStyleMemo',
  'speedy',
  'nonce',
] as const

/** Warns, once for each message, about the options of `CACHE_OPTIONS` given to an engine that was given a cache too. */
function warnIgnoredOptions(options: EngineOptions, warn: (key: string, message: string) => void) {
  const ignored = CACHE_OPTIONS.filter((name) => options[name] !== undefined)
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
