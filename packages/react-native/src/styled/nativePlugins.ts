import { useContext } from 'react'
import type { NativeStyleObject } from '../native'
import type { NativeDirection, NativePlugin } from '../types'
import { DirectionContext } from './DirectionContext'

/** The plugins that have `native`: the only ones the binding runs. */
export function readNativePlugins(plugins: readonly NativePlugin[]): readonly NativePlugin[] {
  return plugins.filter((plugin) => plugin.native !== undefined)
}

/** The direction of the nearest provider. */
function useDirection(): NativeDirection {
  return useContext(DirectionContext)
}

/** What the reader gives, with no hook, when no plugin works on native styles. */
function useNoDirection(): undefined {
  return undefined
}

/**
 * The hook that reads the direction for a render: one that reads `DirectionContext` when there are native
 * plugins, else one that reads nothing. It is chosen when the style is made, so a component calls the
 * context hook in every render or in none.
 */
export function createDirectionReader(
  natives: readonly NativePlugin[]
): () => NativeDirection | undefined {
  return natives.length === 0 ? useNoDirection : useDirection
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
  if (dir === undefined) return style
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
  for (const key of Object.keys(entries)) result[key] = applyPlugins(entries[key], natives, dir)
  entriesMade.set(entries, { dir, result })
  return result as E
}
