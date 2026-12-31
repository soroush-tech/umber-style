import { use, useContext } from 'react'
import { isMarkedValue } from '@umber-style/core/internal'
import type { NativeStyleObject } from '../native'
import type { NativeDirection, NativePlugin } from '../types'
import { DirectionContext } from './DirectionContext'
import { keepEntryParts } from './entryParts'

/** The plugins that have `native`: the only ones the binding runs. */
export function readNativePlugins(plugins: readonly NativePlugin[]): readonly NativePlugin[] {
  return plugins.filter((plugin) => plugin.native !== undefined)
}

/** The handler of a marked value that resolves it for a direction (it has `native`), when no plugin does; undefined for a value with none. */
export function readHandler(value: unknown): NativePlugin | undefined {
  if (!isMarkedValue(value)) return undefined
  const handler = value.handler as NativePlugin | undefined
  return handler?.native === undefined ? undefined : handler
}

/** Whether `style` has a marked value at its top level that its own handler resolves. */
export function hasHandledValue(style: object): boolean {
  return Object.values(style).some((value) => readHandler(value) !== undefined)
}

/** Whether `style`, or a part of it (a condition, media, state or `native` part), has a marked value that its handler resolves. */
export function holdsHandledValue(style: object): boolean {
  return Object.values(style).some(
    (value) =>
      readHandler(value) !== undefined ||
      (typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        holdsHandledValue(value))
  )
}

/** `style` with each marked value that its handler resolves resolved for `dir`, the same object when none is. */
function resolveHandled(style: NativeStyleObject, dir: NativeDirection): NativeStyleObject {
  let result = style
  for (const value of Object.values(style)) {
    const handler = readHandler(value)
    if (handler !== undefined)
      result = (handler.native as NonNullable<NativePlugin['native']>)(result, { dir })
  }
  return result
}

/**
 * `style`, a `style` prop, or a copy of it where each marked value that its handler resolves (`dir()`) is
 * resolved for the direction, in a list at any depth and at the top level of an object; the same value when
 * it holds none, and then the direction is not read. No plugin runs: the prop is not flipped. A shared
 * value given as the whole style (`isValue`) is not walked.
 */
export function resolveDirected(
  style: unknown,
  isValue: ((value: unknown) => boolean) | undefined,
  readDirection: () => NativeDirection
): unknown {
  if (Array.isArray(style)) {
    const items = style.map((item) => resolveDirected(item, isValue, readDirection))
    return items.every((item, index) => item === style[index]) ? style : items
  }
  if (typeof style !== 'object' || style === null || isValue?.(style)) return style
  return hasHandledValue(style)
    ? resolveHandled(style as NativeStyleObject, readDirection())
    : style
}

/** The direction of the nearest provider. */
export function useDirection(): NativeDirection {
  return useContext(DirectionContext)
}

/** Whether the entries of a sheet hold a value that its handler resolves, by the entries (held weakly). */
const handledEntries = new WeakMap<object, boolean>()

/** Remembers whether the styles an object sheet was made from hold a value that its handler resolves: reading its entries would register them all. */
export function rememberHandled(sheet: object, styles: Record<string, object>): void {
  handledEntries.set(sheet, Object.values(styles).some(holdsHandledValue))
}

/**
 * The direction for the entries of a sheet when no plugin works on native styles: read only when an entry
 * holds a marked value that its handler resolves (`dir()`), which `use` allows in any render.
 */
export function useHandledDirection(
  entries: Record<string, NativeStyleObject>
): NativeDirection | undefined {
  let isHandled = handledEntries.get(entries)
  if (isHandled === undefined) {
    isHandled = Object.values(entries).some(hasHandledValue)
    handledEntries.set(entries, isHandled)
  }
  return isHandled ? use(DirectionContext) : undefined
}

/** What the plugins made of each style, by the plugin list, the style (held weakly) and the direction. */
const made = new WeakMap<
  readonly NativePlugin[],
  WeakMap<object, Partial<Record<NativeDirection, NativeStyleObject>>>
>()

/** `style` through each plugin in turn for `dir`; the same result for the same list, style and direction. With no `dir` the style as it is. */
export function applyPlugins(
  style: NativeStyleObject,
  natives: readonly NativePlugin[],
  dir: NativeDirection | undefined
): NativeStyleObject {
  if (dir === undefined || (natives.length === 0 && !hasHandledValue(style))) return style
  let byStyle = made.get(natives)
  if (byStyle === undefined) {
    byStyle = new WeakMap()
    made.set(natives, byStyle)
  }
  let byDir = byStyle.get(style)
  if (byDir === undefined) {
    byDir = {}
    byStyle.set(style, byDir)
  }
  let result = byDir[dir]
  if (result === undefined) {
    result = style
    for (const plugin of natives) {
      result = (plugin.native as NonNullable<NativePlugin['native']>)(result, { dir })
    }
    result = resolveHandled(result, dir)
    byDir[dir] = result
  }
  return result
}

/** The entries of a sheet and the direction they were last made for, with the result. */
const entriesMade = new WeakMap<
  object,
  { readonly dir: NativeDirection; readonly result: Record<string, NativeStyleObject> }
>()

/** `entries` with each entry through the plugins; the same object again for the same entries and direction. */
export function applyPluginsToEntries<E extends Record<string, NativeStyleObject>>(
  entries: E,
  natives: readonly NativePlugin[],
  dir: NativeDirection | undefined
): E {
  if (dir === undefined) return entries
  const last = entriesMade.get(entries)
  if (last?.dir === dir) return last.result as E
  const result: Record<string, NativeStyleObject> = {}
  for (const key of Object.keys(entries)) {
    result[key] = keepEntryParts(applyPlugins(entries[key], natives, dir), entries[key], (style) =>
      applyPlugins(style, natives, dir)
    )
  }
  entriesMade.set(entries, { dir, result })
  return result as E
}
