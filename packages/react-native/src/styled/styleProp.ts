import type { NativeCondition, InteractionState } from '../state'
import type { NativeStyleObject } from '../native'
import { readWindowState, useMediaKey, type WindowState } from '../window'
import { readEntryParts, type EntryParts } from './entryParts'
import type { Motion } from '../types'
import { registerStyles } from './registerStyles'
import { toEntries } from './styledParts'
import {
  collectKeys,
  hasMotion,
  NO_KEYS,
  toNativeStyle,
  type NativeSettings,
  type StyleKeys,
} from './toNativeStyle'
import { addLayers, createBlock, mergeLayers, orderAsWeb, type Layer } from './webOrder'

/** `found`, or a new set of keys when there is none, with `keys` added to it. */
function addKeys(found: StyleKeys | undefined, keys: StyleKeys): StyleKeys {
  const into = found ?? { ...NO_KEYS, queries: [], states: [], attributes: [] }
  into.isConditional ||= keys.isConditional
  into.hasScheme ||= keys.hasScheme
  for (const query of keys.queries) if (!into.queries.includes(query)) into.queries.push(query)
  for (const state of keys.states) if (!into.states.includes(state)) into.states.push(state)
  for (const name of keys.attributes) {
    if (!into.attributes.includes(name)) into.attributes.push(name)
  }
  return into
}

/**
 * What the `style` prop `style` depends on: the keys of its objects and of its sheet entries, in lists at
 * any depth; undefined when it names none. A function and a shared value (`isValue`) are not read.
 */
export function readStyleKeys(
  style: unknown,
  isValue: ((value: unknown) => boolean) | undefined,
  found?: StyleKeys
): StyleKeys | undefined {
  if (typeof style !== 'object' || style === null) return found
  if (Array.isArray(style)) {
    let into = found
    for (const item of style) into = readStyleKeys(item, isValue, into)
    return into
  }
  const parts = readEntryParts(style)
  if (parts !== undefined) return addKeys(found, parts.keys)
  if (isValue?.(style)) return found
  return collectKeys(style as Record<string, unknown>, found)
}

/**
 * Whether the `style` prop `style` has an animation or transition key, where `motion` runs them: in its
 * objects and its sheet entries, in lists at any depth, and in their parts, whether they apply or not. A
 * function and a shared value are not read.
 */
function holdsStyleMotion(style: unknown, motion: Motion): boolean {
  if (typeof style !== 'object' || style === null) return false
  if (Array.isArray(style)) return style.some((item) => holdsStyleMotion(item, motion))
  const parts = readEntryParts(style)
  if (parts !== undefined) return hasMotion(parts.source)
  return !motion.isValue(style) && hasMotion(style as Record<string, unknown>)
}

/** Whether `made` holds under `key` what `item` does: the same value, or a list of the same items. */
function isKept(item: Record<string, unknown>, made: Record<string, unknown>, key: string) {
  const before = item[key]
  const after = made[key]
  if (!Array.isArray(before) || !Array.isArray(after)) return Object.is(before, after)
  return before.length === after.length && before.every((value, i) => Object.is(value, after[i]))
}

/**
 * The object `item`, which holds motion and no key to resolve, made a native style as a style of `styled`
 * is; `item` itself where that changes nothing, as for a sheet entry, which is translated already.
 */
function translateItem(item: Record<string, unknown>, settings: NativeSettings): NativeStyleObject {
  const made = toNativeStyle(item, undefined, settings) as Record<string, unknown>
  const keys = Object.keys(made)
  const isSame =
    keys.length === Object.keys(item).length && keys.every((key) => isKept(item, made, key))
  return (isSame ? item : made) as NativeStyleObject
}

/** What resolving a `style` prop reads. */
interface PropContext {
  readonly condition: NativeCondition | undefined
  readonly state: WindowState | undefined
  readonly interaction: InteractionState | undefined
  readonly settings: NativeSettings
}

/** The style at `id` of a sheet entry: made once, and registered with the platform unless a state leads to it. */
function readMade(
  parts: EntryParts,
  id: string,
  isResting: boolean,
  make: () => NativeStyleObject
): NativeStyleObject {
  let style = parts.made.get(id)
  if (style === undefined) {
    const made = make()
    style = isResting ? registerStyles([['style', made]]).style : made
    parts.made.set(id, style)
  }
  return style
}

/**
 * `style`, a `style` prop that has a key to resolve or motion to translate, resolved for `context`: its
 * items in the order the web gives (`webOrder.ts`). An item with neither is the same value as given.
 */
function resolveStyle(style: unknown, context: PropContext): unknown[] {
  const { condition, state, interaction, settings } = context
  const root = createBlock()
  const top = { block: root, states: 0, isScoped: false }
  const blocks = { condition, state, interaction, remBase: settings.remBase }
  // The sheet entry each item of layers came from, for one that did.
  const entries = new Map<readonly Layer[], EntryParts>()
  const items = toEntries([style]).map((item) => {
    const layers: Layer[] = []
    const parts = typeof item === 'object' ? readEntryParts(item as object) : undefined
    if (parts !== undefined) {
      const convert = (declarations: Record<string, unknown>, path: string) =>
        readMade(parts, path, !path.includes('@state') && !path.includes('&['), () =>
          parts.convert(declarations)
        )
      addLayers(parts.source, top, { ...blocks, remBase: parts.remBase }, convert, layers)
      entries.set(layers, parts)
    } else if (readStyleKeys(item, settings.motion?.isValue) !== undefined) {
      const convert = (declarations: Record<string, unknown>) =>
        toNativeStyle(declarations, undefined, settings)
      addLayers(item as Record<string, unknown>, top, blocks, convert, layers)
    } else {
      const { motion } = settings
      const isMoving = motion !== undefined && holdsStyleMotion(item, motion)
      const made = isMoving ? translateItem(item as Record<string, unknown>, settings) : item
      layers.push({ ...top, style: made as NativeStyleObject })
    }
    return layers
  })
  return orderAsWeb(items, root, (layers) => {
    const parts = entries.get(layers)
    if (parts === undefined || layers.length === 1) return mergeLayers(layers)
    const id = layers.map((layer) => layer.block.path).join('|')
    const isResting = layers.every((layer) => layer.states === 0)
    return readMade(parts, id, isResting, () => mergeLayers(layers))
  })
}

/**
 * The `style` prop of one render of a styled component: the keys it names, whether it holds motion, and the
 * style for what the component is doing. It calls one hook in every render, whatever `style` holds: the
 * media key, which subscribes to the window only while `style` names a media query or a color scheme that
 * no provider decides, or holds motion (for reduced motion). The provider is read (`readCondition`, with `use`) only while `style` has a condition key.
 */
export function useStyleProp(
  style: unknown,
  settings: NativeSettings,
  readCondition: () => NativeCondition
) {
  const keys = readStyleKeys(style, settings.motion?.isValue)
  const condition = keys?.isConditional ? readCondition() : undefined
  const queries = keys?.queries ?? NO_KEYS.queries
  const shouldWatchScheme = !!keys?.hasScheme && condition?.colorScheme === undefined
  const { motion } = settings
  const isMoving = motion !== undefined && holdsStyleMotion(style, motion)
  useMediaKey(queries, shouldWatchScheme, settings.remBase, isMoving)
  const state = queries.length > 0 ? readWindowState() : undefined
  const resolve = (interaction?: InteractionState): unknown =>
    keys === undefined && !isMoving
      ? style
      : resolveStyle(style, { condition, state, interaction, settings })
  return { keys, isMoving, resolve }
}
