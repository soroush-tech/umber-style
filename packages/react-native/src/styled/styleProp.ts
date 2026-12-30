import type { NativeCondition, InteractionState } from '../state'
import type { NativeStyleObject } from '../native'
import { readMediaKey, readWindowState, useMediaKey, type WindowState } from '../window'
import { readEntryParts, STATE_ORDER, type EntryParts } from './entryParts'
import { registerStyles } from './registerStyles'
import {
  collectKeys,
  NO_KEYS,
  toNativeStyle,
  type NativeSettings,
  type StyleKeys,
} from './toNativeStyle'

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

/** What resolving a `style` prop reads. */
interface PropContext {
  readonly condition: NativeCondition | undefined
  readonly state: WindowState | undefined
  readonly interaction: InteractionState | undefined
  readonly settings: NativeSettings
}

/** A sheet entry resolved for `context`: registered with the platform while no state holds, and the same object for the same context. */
function resolveEntry(parts: EntryParts, context: PropContext): NativeStyleObject {
  const { condition, state, interaction } = context
  const { keys, remBase, read, resolve } = parts
  const hasScheme = keys.hasScheme && condition?.colorScheme === undefined
  const window = readMediaKey(keys.queries, hasScheme, remBase)
  return read(window, condition, interaction, () => {
    const made = resolve(condition, state, interaction)
    const isResting =
      !interaction?.attributes?.length && STATE_ORDER.every((name) => !interaction?.[name])
    return isResting ? registerStyles([['style', made]]).style : made
  })
}

/** `style`, a `style` prop, with each object or sheet entry that has a key to resolve resolved for `context`; the others are the same objects. */
function resolveStyle(style: unknown, context: PropContext): unknown {
  if (typeof style !== 'object' || style === null) return style
  if (Array.isArray(style)) return style.map((item) => resolveStyle(item, context))
  const parts = readEntryParts(style)
  if (parts !== undefined) return resolveEntry(parts, context)
  const { condition, settings, state, interaction } = context
  if (readStyleKeys(style, settings.motion?.isValue) === undefined) return style
  return toNativeStyle(style as Record<string, unknown>, condition, settings, state, interaction)
}

/**
 * The `style` prop of one render of a styled component: the keys it names, and the style for what the
 * component is doing. It calls one hook in every render, whatever `style` holds: the media key, which
 * subscribes to the window only while `style` names a media query or a color scheme that no provider
 * decides. The provider is read (`readCondition`, with `use`) only while `style` has a condition key.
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
  useMediaKey(queries, shouldWatchScheme, settings.remBase)
  const state = queries.length > 0 ? readWindowState() : undefined
  const resolve = (interaction?: InteractionState): unknown =>
    keys === undefined ? style : resolveStyle(style, { condition, state, interaction, settings })
  return { keys, resolve }
}
