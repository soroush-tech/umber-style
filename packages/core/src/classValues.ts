import type { ClassValue } from './cache'
import { isSheetEntry, readEntrySource, type EntrySource, type SheetEntry } from './sheetEntry'
import type { StyleObject } from './serialize'
import { createThemedEntryError, isThemedEntry } from './themedEntry'

/** The class names in `value`, a class string or a sheet entry. */
export function splitClassNames(value: string | SheetEntry): string[] {
  const names = typeof value === 'string' ? value : value.className
  return names.split(/\s+/).filter(Boolean)
}

/** Sorts the class names of a class string or sheet entry: a registered class is a style to merge, the rest pass through. */
function sortClassNames(
  value: string | SheetEntry,
  registered: ReadonlyMap<string, StyleObject>,
  styles: StyleObject[],
  rawClasses: string[]
): void {
  for (const name of splitClassNames(value)) {
    const style = registered.get(name)
    if (style) styles.push(style)
    else rawClasses.push(name)
  }
}

/** What `sortClassValues` finds: the styles to merge, the class names to pass through, and the entries. */
export interface SortedValues {
  styles: StyleObject[]
  rawClasses: string[]
  /** The source of the last entry among the values. */
  entry: EntrySource | undefined
  /** The entry when the one style is its own, set once every value is read. */
  sole: EntrySource | undefined
  /** Told about each value that is left out because it is not a style. */
  report: ((value: unknown) => void) | undefined
}

/** Whether `value` is not a style, a class name or an entry (a number, `true`, a function): it is left out, and `report` is told. */
function isLeftOut(value: unknown, report: ((value: unknown) => void) | undefined): boolean {
  if (typeof value === 'string' || isSheetEntry(value)) return false
  report?.(value)
  return true
}

/** Adds a style object (not an entry) to `sorted`; a handle of a themed sheet has no theme here, so it throws. */
function addStyleObject(value: object, sorted: SortedValues): void {
  if (isThemedEntry(value)) {
    throw createThemedEntryError('A class (apply, css(), the styles of styled)')
  }
  sorted.styles.push(value as StyleObject)
}

/** Adds a class name or an entry to `sorted`: an entry a cache made is merged as a style, any other is read as class names. */
function addNameOrEntry(
  value: string | SheetEntry,
  registered: ReadonlyMap<string, StyleObject>,
  adopt: (entry: SheetEntry) => SheetEntry,
  sorted: SortedValues
): void {
  const source = typeof value === 'string' ? undefined : readEntrySource(adopt(value))
  if (source) {
    sorted.styles.push(source.style)
    sorted.entry = source
    return
  }
  sortClassNames(value, registered, sorted.styles, sorted.rawClasses)
}

/** Adds `items` to `sorted`, in order, a list read item by item (see `sortClassValues`). */
function addClassValues(
  items: readonly ClassValue[],
  registered: ReadonlyMap<string, StyleObject>,
  adopt: (entry: SheetEntry) => SheetEntry,
  sorted: SortedValues
): void {
  for (const value of items) {
    if (!value) continue
    if (Array.isArray(value)) {
      addClassValues(value as readonly ClassValue[], registered, adopt, sorted)
    } else if (typeof value === 'object' && !isSheetEntry(value)) {
      addStyleObject(value, sorted)
    } else if (!isLeftOut(value, sorted.report)) {
      addNameOrEntry(value, registered, adopt, sorted)
    }
  }
}

/**
 * Splits `values` into the styles to merge (the style of an entry a cache made, registered classes
 * resolved back) and the class names to pass through; a list among them is read in order, as if its items
 * were given one by one. `sole` is the entry when the one style is its own; an entry of another cache is
 * first made this cache's own with `adopt`.
 */
export function sortClassValues(
  values: readonly ClassValue[],
  registered: ReadonlyMap<string, StyleObject>,
  adopt: (entry: SheetEntry) => SheetEntry,
  report?: (value: unknown) => void
): SortedValues {
  const sorted: SortedValues = {
    styles: [],
    rawClasses: [],
    entry: undefined,
    sole: undefined,
    report,
  }
  addClassValues(values, registered, adopt, sorted)
  if (sorted.styles.length === 1) sorted.sole = sorted.entry
  return sorted
}
