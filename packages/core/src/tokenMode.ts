import type { TokenMode } from './tokens'

/** A mode by its current name: `reference`, `inline` and `raw` are read as `fallback`, `val` and `asIs`. */
export type CurrentMode = 'variable' | 'fallback' | 'val' | 'asIs'

/** The key under which a mark keeps its mode on an object: one symbol for every copy of the package. */
export const MODE_MARK: unique symbol = Symbol.for('umber-style.tokenMode')

const RENAMED = new Map<TokenMode, CurrentMode>([
  ['reference', 'fallback'],
  ['inline', 'val'],
  ['raw', 'asIs'],
])

/** The current name of `mode`. */
export function toCurrentMode(mode: TokenMode): CurrentMode {
  return RENAMED.get(mode) ?? (mode as CurrentMode)
}

/** What an engine remembers of the marks it has seen in themes. */
export interface TokenMemory {
  /** The mode of each dotted path a theme marked; the root is the empty path. */
  marks: Map<string, CurrentMode>
  /** The dotted paths above each marked path, the root left out. */
  parents: Set<string>
}

/** Makes the memory of an engine: nothing is marked. */
export function createTokenMemory(): TokenMemory {
  return { marks: new Map(), parents: new Set() }
}

/** Whether `value` is an array or an object made by a literal: what a theme is walked into. */
export function isContainer(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null || Array.isArray(value)
}

/** The mode `node` is marked with, or undefined. */
function readMark(node: unknown): CurrentMode | undefined {
  return isContainer(node) ? (node as { [MODE_MARK]?: CurrentMode })[MODE_MARK] : undefined
}

/** Keeps the mark of `node`, if it has one, as the mode of `path`, and the paths above it. */
export function learnMark(memory: TokenMemory, path: readonly string[], node: unknown): void {
  const mode = readMark(node)
  if (mode === undefined) return
  memory.marks.set(path.join('.'), mode)
  for (let length = 1; length < path.length; length++) {
    memory.parents.add(path.slice(0, length).join('.'))
  }
}

/** Whether a container inside `node` (not `node` itself) has a mark; `seen` holds the containers met, so a cycle ends the walk. */
function searchMark(node: Record<string, unknown>, seen: Set<object>): boolean {
  seen.add(node)
  return Object.values(node).some(
    (child) =>
      readMark(child) !== undefined ||
      (isContainer(child) && !seen.has(child) && searchMark(child, seen))
  )
}

// Whether a container has a mark below it, found once for each: kept weakly.
const below = new WeakMap<object, boolean>()

/** Whether a container inside `node` (not `node` itself) has a mark. */
export function hasMarkBelow(node: unknown): boolean {
  if (!isContainer(node)) return false
  let found = below.get(node)
  if (found === undefined) {
    found = searchMark(node, new Set())
    below.set(node, found)
  }
  return found
}
