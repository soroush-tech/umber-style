import { tidy } from './calc'
import { LENGTH_KEYS } from './units'

/** A number and `em`, once the white space around it is cut: what `em()` writes, and the same written by hand. */
const EM_PATTERN = /^\s*(-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)em\s*$/i

const LENGTH_KEY_SET = new Set<string>(LENGTH_KEYS)

/** The keys whose value is an offset: its `width` and `height` are lengths. */
const OFFSET_KEYS = new Set(['shadowOffset', 'textShadowOffset'])

/** The styles that hold an em a length is read from: a style that is not here needs no look. */
const emStyles = new WeakSet<object>()

/** What a length in `em` becomes: a number, or undefined to leave the value out. `key` is the property of the style. */
export type ReadEm = (key: string, em: number, value: string) => number | undefined

/** Whether an em under `key` is a length that is resolved. */
export function takesEm(key: string): boolean {
  return LENGTH_KEY_SET.has(key) || OFFSET_KEYS.has(key) || key === 'transform'
}

/** The number of `value` when it is a length in `em`. */
function readEm(value: unknown): number | undefined {
  if (typeof value !== 'string') return undefined
  const match = EM_PATTERN.exec(value)
  return match === null ? undefined : Number(match[1])
}

/** Whether `members`, an offset or an item of `transform`, has a length in `em`. */
function hasEmMember(members: unknown): boolean {
  if (typeof members !== 'object' || members === null) return false
  for (const key in members) {
    if (readEm((members as Record<string, unknown>)[key]) !== undefined) return true
  }
  return false
}

/**
 * Whether the value of `key`, one that takes an em, has one. An object is looked into only under a key
 * that holds one (an offset, the list of `transform`), so that a shared value under another is not read.
 */
function hasEmValue(key: string, value: unknown): boolean {
  if (typeof value === 'string') return readEm(value) !== undefined
  if (key === 'transform') return Array.isArray(value) && value.some(hasEmMember)
  if (!OFFSET_KEYS.has(key) || typeof value !== 'object' || value === null) return false
  const { width, height } = value as { width?: unknown; height?: unknown }
  return readEm(width) !== undefined || readEm(height) !== undefined
}

/** Whether `style` has an em. Only the keys that take one are read, so that nothing else (a getter of a shared value) is. */
function findEm(style: object): boolean {
  for (const key in style) {
    if (takesEm(key) && hasEmValue(key, (style as Record<string, unknown>)[key])) return true
  }
  return false
}

/** Marks each style of `style`, one or a list at any depth, that has an em, for `isEmStyle`. It makes nothing for a style with none. */
export function markEms(style: unknown): void {
  if (Array.isArray(style)) {
    for (let index = 0; index < style.length; index++) markEms(style[index])
  } else if (typeof style === 'object' && style !== null && findEm(style)) {
    emStyles.add(style)
  }
}

/** Whether `style` was marked as holding an em. */
export function isEmStyle(style: unknown): boolean {
  return emStyles.has(style as object)
}

/** `members` with each em read; undefined when one is left out, since half an offset or a transform is none. */
function mapMembers(key: string, members: unknown, read: ReadEm): unknown {
  if (!hasEmMember(members)) return members
  const copy = { ...(members as Record<string, unknown>) }
  for (const [name, value] of Object.entries(copy)) {
    const em = readEm(value)
    if (em === undefined) continue
    const next = read(key, em, value as string)
    if (next === undefined) return undefined
    copy[name] = next
  }
  return copy
}

/** The value of `key`, one with an em, with its ems read; undefined when it is left out. */
function mapValue(key: string, value: unknown, read: ReadEm): unknown {
  if (Array.isArray(value)) {
    const items = value.map((item) => mapMembers(key, item, read))
    return items.filter((item) => item !== undefined)
  }
  const em = readEm(value)
  return em === undefined ? mapMembers(key, value, read) : read(key, em, value as string)
}

/** A copy of `style` with each length in `em` read by `read`; a value it gives nothing for is left out. */
export function mapEms(style: object, read: ReadEm): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...(style as Record<string, unknown>) }
  for (const key of Object.keys(copy)) {
    if (!takesEm(key) || !hasEmValue(key, copy[key])) continue
    const next = mapValue(key, copy[key], read)
    if (next === undefined) delete copy[key]
    else copy[key] = next
  }
  return copy
}

/** `em` times `size`, worked on the absolute value with the sign put back after, so that `-x` and `x` give the same size. */
function toPoints(em: number, size: number): number {
  const points = tidy(Math.abs(em) * size)
  return em < 0 ? 0 - points : points
}

/**
 * The styles of one element, in order, with every length in `em` as points, by the rule of CSS: an em
 * `fontSize` is relative to `inherited`, the text size above the element, and every other em to the
 * element's own final `fontSize`, else `inherited`. With neither, `remBase` stands for the missing size, and
 * `onBase` is told which value was read against it. Styles that are not marked stay the same objects.
 */
export function resolveEms(
  entries: readonly unknown[],
  inherited: unknown,
  remBase: number,
  onBase: (key: string, value: string) => void
): unknown[] {
  const isInherited = typeof inherited === 'number'
  const above = isInherited ? inherited : remBase
  let size = above
  let hasOwnSize = false
  for (const entry of entries) {
    const { fontSize } = entry as { fontSize?: unknown }
    const em = readEm(fontSize)
    if (em === undefined && typeof fontSize !== 'number') continue
    size = em === undefined ? (fontSize as number) : toPoints(em, above)
    hasOwnSize = true
  }
  const read: ReadEm = (key, em, value) => {
    const isFontSize = key === 'fontSize'
    if (!isInherited && (isFontSize || !hasOwnSize)) onBase(key, value)
    return toPoints(em, isFontSize ? above : size)
  }
  return entries.map((entry) => (isEmStyle(entry) ? mapEms(entry as object, read) : entry))
}
