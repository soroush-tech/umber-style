import type { ClassValue, GlobalRules } from '../cache'
import { createThemedSheet, findEntryCache, rejectThemedEntries, type SheetEntry } from '../sheet'
import type { WebStyleObject } from '../style'
import type { DeepPartial } from '../theme'
import type { ColorScheme, ObjectSheet } from '../types'
import { createEngine } from './createEngine'
import type { BindingOptions, Engine } from './engineTypes'

/** Writes `sets` into the cache of `engine`, in order, as rules that a component rendered, and returns the function that releases them all. */
export function insertGlobalSets(
  engine: Pick<Engine<never>, 'cache'>,
  sets: readonly GlobalRules[]
): () => void {
  const releases = sets.map((set) => engine.cache.insertGlobal(set, { isRendered: true }))
  return () => {
    for (const release of releases) release()
  }
}

/** The engine of a binding's `createStyle(theme, options)`: the one in `options`, else a new one; either way it has `theme` as its base theme when it has none. */
export function createStyleEngine<T extends object>(
  theme: T,
  options: BindingOptions<T>
): Engine<T> {
  const engine = options.engine ?? createEngine(theme, options)
  if (engine.givenTheme === undefined) engine.setTheme(theme)
  return engine
}

/**
 * The `StyleSheet.create` of a style over `engine`: an object sheet is the entries of the engine; a
 * function of the theme is a sheet whose handles (`sheet.card`) a styled component resolves with
 * `useStyle` in its render. `isMerged` is for a binding that merges the objects of a list into one, so that
 * the key of a handle is kept and found by its id.
 */
export function createSheetCreator<T>(
  engine: Engine<T>,
  useStyle: (sheet: never) => unknown,
  isMerged?: boolean
): (styles: ObjectSheet<string> | ((theme: T) => Record<string, WebStyleObject>)) => unknown {
  return (styles) => {
    if (typeof styles !== 'function') return engine.createSheet(styles)
    const sheet = engine.createSheet(styles)
    return createThemedSheet(sheet, {
      readEntry: (key) => (useStyle(sheet as never) as Record<string, SheetEntry>)[key],
      isMerged,
    })
  }
}

/**
 * The result of `apply(...entries)` of a web binding: the class of the entries, in the attribute of the
 * binding (`className` or `class`), or undefined for none. The class is made in the cache of the entries,
 * which under a cache provider is that cache's, else the engine's. A handle of a sheet made from a
 * function of the theme is an error.
 */
export function applyEntries<A extends string>(
  engine: Pick<Engine<never>, 'cache'>,
  entries: readonly ClassValue[],
  attribute: A
): Record<A, string | undefined> {
  rejectThemedEntries(entries, 'apply()')
  const cache = findEntryCache(entries) ?? engine.cache
  return { [attribute]: cache.css(...entries) || undefined } as Record<A, string | undefined>
}

/**
 * The class string of the wrapper of a nested provider: the theme class of its own theme (`given`), the
 * theme class of the themes of the nested providers down to it merged (`nested`), left out when the first
 * already holds it, the scope class that has `display: contents`, and `className` when the app gives one.
 */
export function createScopeClassName<T>(
  engine: Engine<T>,
  given: DeepPartial<T>,
  nested: DeepPartial<T>,
  colorScheme: ColorScheme | undefined,
  className?: string
): string {
  const own = engine.themeClass(given, colorScheme)
  const full = engine.themeId(nested, colorScheme)
  return [own, own.startsWith(`${full} `) ? '' : full, engine.scopeClass(), className]
    .filter(Boolean)
    .join(' ')
}
