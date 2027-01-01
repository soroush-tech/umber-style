import { use, useContext } from 'react'
import { isMarkedValue, readKeyframesHandlers } from '@umber-style/core/internal'
import type { NativeStyleObject } from '../native'
import type { NativeDirection, NativePlugin, NativePluginContext } from '../pluginTypes'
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

/** The handler of the first marked value in `item`, one of a `transform` list: a value of a key, or in its `translate`. */
function findInItem(item: unknown): NativePlugin | undefined {
  if (typeof item !== 'object' || item === null) return undefined
  for (const key in item) {
    const value = (item as Record<string, unknown>)[key]
    const isList = key === 'translate' && Array.isArray(value)
    const handler = readHandler(isList ? value.find(readHandler) : value)
    if (handler !== undefined) return handler
  }
  return undefined
}

/** The handler that resolves `value`, the value of `key`: its own, or under `transform` that of a marked value in an item of the list. */
function findHandler(key: string, value: unknown): NativePlugin | undefined {
  if (key !== 'transform' || !Array.isArray(value)) return readHandler(value)
  for (const item of value) {
    const handler = findInItem(item)
    if (handler !== undefined) return handler
  }
  return undefined
}

/** Whether `style` has a marked value, at its top level or in an item of `transform`, that its own handler resolves. */
export function hasHandledValue(style: object): boolean {
  for (const key in style) {
    if (findHandler(key, (style as Record<string, unknown>)[key]) !== undefined) return true
  }
  return false
}

/** Whether `value`, that of `key`, names an animation with a marked value in its steps, which has steps for each direction. */
function namesHandledSteps(key: string, value: unknown): boolean {
  return (
    (key === 'animationName' || key === 'animation') &&
    readKeyframesHandlers(String(value)).length > 0
  )
}

/** Whether `style`, or a part of it (a condition, media, state or `native` part), has a marked value that its handler resolves, or names an animation whose steps have one. */
export function holdsHandledValue(style: object): boolean {
  for (const key in style) {
    const value = (style as Record<string, unknown>)[key]
    if (findHandler(key, value) !== undefined || namesHandledSteps(key, value)) return true
    const isPart = typeof value === 'object' && value !== null && !Array.isArray(value)
    if (isPart && holdsHandledValue(value)) return true
  }
  return false
}

/** `style` with each marked value that its handler resolves resolved for `context`, the same object when none is. */
function resolveHandled(style: NativeStyleObject, context: NativePluginContext): NativeStyleObject {
  let result = style
  for (const key in style) {
    const handler = findHandler(key, (style as Record<string, unknown>)[key])
    if (handler !== undefined)
      result = (handler.native as NonNullable<NativePlugin['native']>)(result, context)
  }
  return result
}

/**
 * `style`, a `style` prop, or a copy of it where each marked value that its handler resolves (`dir()`) is
 * resolved for the direction, in a list at any depth, at the top level of an object and in the items of its
 * `transform`; the same value when
 * it holds none, and then the direction is not read. No plugin runs: the prop is not flipped. A shared
 * value given as the whole style (`isValue`) is not walked.
 */
export function resolveDirected(
  style: unknown,
  isValue: ((value: unknown) => boolean) | undefined,
  readContext: () => NativePluginContext
): unknown {
  if (Array.isArray(style)) {
    const items = style.map((item) => resolveDirected(item, isValue, readContext))
    return items.every((item, index) => item === style[index]) ? style : items
  }
  if (typeof style !== 'object' || style === null || isValue?.(style)) return style
  return hasHandledValue(style) ? resolveHandled(style as NativeStyleObject, readContext()) : style
}

/** `style`, one object, through the `nativeSides` of each plugin in turn. */
function turnSides(
  style: NativeStyleObject,
  plugins: readonly NativePlugin[],
  context: NativePluginContext
): NativeStyleObject {
  return plugins.reduce((made, plugin) => plugin.nativeSides?.(made, context) ?? made, style)
}

/**
 * `style`, a `style` prop, with each object of it, in a list at any depth, through `turnSides`; the same value
 * when none changes. A shared value given as the whole style (`isValue`) is not walked.
 */
export function turnProp(
  style: unknown,
  plugins: readonly NativePlugin[],
  isValue: ((value: unknown) => boolean) | undefined,
  context: NativePluginContext
): unknown {
  if (Array.isArray(style)) {
    const items = style.map((item) => turnProp(item, plugins, isValue, context))
    return items.every((item, index) => item === style[index]) ? style : items
  }
  if (typeof style !== 'object' || style === null || isValue?.(style)) return style
  return turnSides(style as NativeStyleObject, plugins, context)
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

/** What the plugins made of each style, by the plugin list, the style (held weakly) and the context. */
const made = new WeakMap<
  readonly NativePlugin[],
  WeakMap<object, Record<string, NativeStyleObject | undefined>>
>()

/**
 * `style` through each plugin in turn for `dir`; the same result for the same list, style and context. With
 * no `dir` the style as it is. `isAlignMirrored` is false for a `TextInput` only (`NativePluginContext`).
 */
export function applyPlugins(
  style: NativeStyleObject,
  natives: readonly NativePlugin[],
  dir: NativeDirection | undefined,
  isAlignMirrored = true
): NativeStyleObject {
  if (dir === undefined || (natives.length === 0 && !hasHandledValue(style))) return style
  let byStyle = made.get(natives)
  if (byStyle === undefined) {
    byStyle = new WeakMap()
    made.set(natives, byStyle)
  }
  let byContext = byStyle.get(style)
  if (byContext === undefined) {
    byContext = {}
    byStyle.set(style, byContext)
  }
  const key = `${dir} ${isAlignMirrored}`
  let result = byContext[key]
  if (result === undefined) {
    const context = { dir, isAlignMirrored }
    result = style
    for (const plugin of natives) {
      result = (plugin.native as NonNullable<NativePlugin['native']>)(result, context)
    }
    result = resolveHandled(result, context)
    byContext[key] = result
  }
  return result
}

/** The entries of a sheet and the direction they were last made for, with the result. */
const entriesMade = new WeakMap<
  object,
  { readonly dir: NativeDirection; readonly result: Record<string, NativeStyleObject> }
>()

/** `entries` with each entry through the plugins; the same object again for the same entries and direction. A sheet does not know its element, so its entries are made for a `Text`. */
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
