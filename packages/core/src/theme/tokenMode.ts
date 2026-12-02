import { isPlainObject } from './isPlainObject'
import type { TokenMode } from './tokens'

/** A mode by its current name: `reference`, `inline` and `raw` are read as `fallback`, `val` and `asIs`. */
export type CurrentMode = 'variable' | 'fallback' | 'val' | 'asIs'

/**
 * What a mark adds to the type of the object it marks: an optional member under the symbol the mark is
 * kept under, which holds the mode. The type `ThemeRefs` reads it; there is no such member at run time
 * once `defineTheme` has read the mark, and it is not exported from a package.
 */
export interface ModeMarked<M extends CurrentMode> {
  readonly [mark: symbol]: M
}

/** The key of a theme that holds its token modes, by dotted path: reserved, never a token. */
export const MODES_KEY = '$modes'

/** The key under which a mark keeps its mode on an object: one symbol for every copy of the package. */
export const MODE_MARK: unique symbol = Symbol.for('umber-style.tokenMode')

const RENAMED = new Map<TokenMode, CurrentMode>([
  ['reference', 'fallback'],
  ['inline', 'val'],
  ['raw', 'asIs'],
])

const MODE_NAMES: ReadonlySet<string> = new Set([
  'variable',
  'fallback',
  'val',
  'asIs',
  ...RENAMED.keys(),
])

/** The current name of `mode`. */
export function toCurrentMode(mode: TokenMode): CurrentMode {
  return RENAMED.get(mode) ?? (mode as CurrentMode)
}

/** Whether `value` is the name of a mode, current or old. */
export function isModeName(value: unknown): value is TokenMode {
  return typeof value === 'string' && MODE_NAMES.has(value)
}

/** Whether `value` is an array or an object made by a literal: what a theme is walked into. */
export function isContainer(value: unknown): value is Record<string, unknown> {
  return Array.isArray(value) || isPlainObject(value)
}

/** The mode `node` is marked with, or undefined: only an array or a plain object is read. */
export function readMark(node: unknown): CurrentMode | undefined {
  return isContainer(node) ? (node as { [MODE_MARK]?: CurrentMode })[MODE_MARK] : undefined
}

/** The `$modes` of `theme` as it was written: undefined unless `theme` is a plain object with a plain object under `$modes`. */
export function readThemeModes(theme: unknown): Readonly<Record<string, unknown>> | undefined {
  const modes = isPlainObject(theme) ? theme[MODES_KEY] : undefined
  return isPlainObject(modes) ? modes : undefined
}

/** The entries of `modes` whose value names a mode, each with its current name: the others are not read. */
export function toModeEntries(
  modes: Readonly<Record<string, unknown>> | undefined
): [string, CurrentMode][] {
  return Object.entries(modes ?? {})
    .filter((entry): entry is [string, TokenMode] => isModeName(entry[1]))
    .map(([path, mode]) => [path, toCurrentMode(mode)])
}
