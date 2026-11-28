import type { Cache } from './cache'
import { isDevelopment } from './devChecks'
import type { StyleObject } from './serialize'
import {
  createSheetEntry,
  ENTRY_KEY_PREFIX,
  isSheetEntry,
  readEntrySource,
  type SheetEntry,
} from './sheetEntry'
import {
  createThemedEntryError,
  findThemedEntry,
  isThemedEntry,
  readThemedSource,
  THEMED_KEY_PREFIX,
  type ThemedSource,
} from './themedEntry'
import type { WebStyleObject } from './webStyle'

/** The entry that the handle of `source` stands for in the component that renders now; the `TypeError` of `css()` where there is no component (`cache` is not given). */
function readHandle(source: ThemedSource | undefined, cache: Cache | undefined): SheetEntry {
  if (cache === undefined) throw createThemedEntryError('css()')
  return (source as ThemedSource).read() as SheetEntry
}

// The keys of the leftovers of a style passed from a server component that were warned about.
const warnedLeftovers = new Set<string>()

/**
 * Warns once for each key, in development, that a styled component (of a binding that does not merge
 * style objects) was given `key` alone in an object with no brand: what an entry or a handle becomes when
 * a server component passes it to a client component, whose CSS does not cross.
 */
function warnLeftover(prefix: string, key: string): void {
  if (warnedLeftovers.has(key) || !isDevelopment()) return
  warnedLeftovers.add(key)
  console.warn(
    `[${prefix}] A style was passed from a server component to a client component (${key}), and its CSS cannot cross: import the sheet in the client component, and pass a plain value such as a string to choose the style.`
  )
}

type FindEntry = ((className: string) => SheetEntry | undefined) | undefined
type Flat = (SheetEntry | WebStyleObject)[]

/** Pushes the entry of the key `key` of an object in which a framework merged entries: the one `findEntry` finds, else only the name. */
function pushEntryKey(
  key: string,
  isLeftover: boolean,
  flat: Flat,
  findEntry: FindEntry,
  cache: Cache | undefined
): void {
  const name = key.slice(ENTRY_KEY_PREFIX.length)
  if (isLeftover) warnLeftover((cache as Cache).prefix, key)
  flat.push(findEntry?.(name) ?? createSheetEntry(name))
}

/** Pushes the handle of the key `key`; only a framework that merges style objects (`findEntry` given) keeps the key of a handle of its own. */
function pushHandleKey(
  key: string,
  isLeftover: boolean,
  flat: Flat,
  findEntry: FindEntry,
  cache: Cache | undefined
): void {
  if (findEntry === undefined) {
    if (isLeftover) warnLeftover((cache as Cache).prefix, key)
    return
  }
  const handle = findThemedEntry(key.slice(THEMED_KEY_PREFIX.length))
  flat.push(readHandle(readThemedSource(handle), cache))
}

/** Splits an object with no source into its entries and handles (by key), then the rest as one style object. */
function visitObject(
  value: object,
  flat: Flat,
  findEntry: FindEntry,
  cache: Cache | undefined
): void {
  const rest: StyleObject = {}
  const pairs = Object.entries(value)
  const isLeftover = cache !== undefined && findEntry === undefined && pairs.length === 1
  for (const [key, item] of pairs) {
    if (key.startsWith(ENTRY_KEY_PREFIX)) {
      pushEntryKey(key, isLeftover && !isSheetEntry(value), flat, findEntry, cache)
    } else if (key.startsWith(THEMED_KEY_PREFIX)) {
      pushHandleKey(key, isLeftover, flat, findEntry, cache)
    } else rest[key] = item
  }
  if (Object.keys(rest).length > 0) flat.push(rest as WebStyleObject)
}

/** Adds what `value` holds to `flat`, in order: one branch for each kind of value (see `flattenStyle`). */
function visitStyle(
  value: unknown,
  flat: Flat,
  findEntry: FindEntry,
  cache: Cache | undefined
): void {
  if (Array.isArray(value)) {
    for (const item of value) visitStyle(item, flat, findEntry, cache)
  } else if (typeof value === 'string' && value) {
    throw new Error(
      'A style given as a string cannot be merged into a class: use a sheet entry or an object.'
    )
  } else if (isThemedEntry(value)) {
    flat.push(readHandle(readThemedSource(value), cache))
  } else if (isSheetEntry(value) && readEntrySource(value)) {
    // A spread copies the brand but not the source, so what has a source is a whole entry.
    flat.push(value)
  } else if (typeof value === 'object' && value !== null) {
    visitObject(value, flat, findEntry, cache)
  }
}

/**
 * What a `style` prop holds, as a flat list in order, for the cache to merge into one class: sheet
 * entries and plain style objects, with arrays flattened and what is empty dropped. An object in which a
 * framework merged entries and plain keys (Vue does) is split back into its entries, then the rest; an
 * entry is looked up by its class name with `findEntry` (a cache's `findEntry`), else it is only the name.
 * A string is an error: a text style cannot be merged into a class.
 *
 * `cache` is given for the `style` prop of a styled component, which has a theme: a handle of a sheet
 * made from a function of the theme is then its entry for the component that renders now (a handle that
 * a framework merged into an object is found by its key where `findEntry` is given, as Vue merges).
 * Without it (`css()`) a handle is a `TypeError`. With `cache` and no `findEntry` (React), an object
 * with no brand whose one key is that of an entry or of a handle is what a server component passing it to
 * a client component left of it, with no CSS: a development warning says so; the entry is its class name
 * as before, and the handle is nothing.
 */
export function flattenStyle(
  style: unknown,
  findEntry?: (className: string) => SheetEntry | undefined,
  cache?: Cache
): (SheetEntry | WebStyleObject)[] {
  const flat: Flat = []
  visitStyle(style, flat, findEntry, cache)
  return flat
}
