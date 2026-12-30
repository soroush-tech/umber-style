import type { StateName } from '@umber-style/core'
import { readSharedState } from '@umber-style/core/internal'
import type { NativeCondition, InteractionState } from '../state'
import type { NativeStyleObject } from '../native'
import type { StyleKeys } from './toNativeStyle'

/** The states, in the order of the part of the key of a resolved style that says which of them hold. */
export const STATE_ORDER: readonly StateName[] = ['hovered', 'pressed', 'focused', 'disabled']

/** A style as resolved for a theme, a color scheme, a window and what a component is doing, made once for each. */
export function createResolvedCache() {
  // By the theme of the condition (held weakly), then by the rest of what resolving reads.
  const byTheme = new WeakMap<object, Map<string, NativeStyleObject>>()
  const withoutTheme = new Map<string, NativeStyleObject>()
  return (
    id: string,
    condition: NativeCondition | undefined,
    interaction: InteractionState | undefined,
    make: () => NativeStyleObject
  ): NativeStyleObject => {
    const theme = condition?.theme
    let found = theme === undefined ? withoutTheme : byTheme.get(theme)
    if (found === undefined) {
      found = new Map()
      byTheme.set(theme as object, found)
    }
    const states = STATE_ORDER.map((state) => (interaction?.[state] === true ? '1' : '0')).join('')
    const scheme = condition?.colorScheme ?? ''
    const key = `${id}|${scheme}|${condition?.name ?? ''}|${states}|${interaction?.attributes?.join(',') ?? ''}`
    let resolved = found.get(key)
    if (resolved === undefined) {
      resolved = make()
      found.set(key, resolved)
    }
    return resolved
  }
}

/** What a sheet entry keeps to be resolved again where the `style` of a styled component is given it. */
export interface EntryParts {
  /** What the source of the entry depends on. */
  readonly keys: StyleKeys
  /** What `1rem` is in the styling of the sheet. */
  readonly remBase: number
  /** The style the entry was made from, with its parts. */
  readonly source: Record<string, unknown>
  /** The declarations of one block of the source as a native style, as the sheet makes them. */
  readonly convert: (declarations: Record<string, unknown>) => NativeStyleObject
  /** The styles made of the source so far, by the blocks they were made of. */
  readonly made: Map<string, NativeStyleObject>
}

// The parts of each entry that has any, by the entry: shared by every copy of the binding, since an app
// may give an entry of one copy to a component of another.
const partsByEntry = readSharedState(
  'react-native.entry-parts@1',
  () => new WeakMap<object, EntryParts>()
)

/** Makes the parts of an entry, with nothing resolved yet. */
export function createEntryParts(
  keys: StyleKeys,
  remBase: number,
  source: Record<string, unknown>,
  convert: EntryParts['convert']
): EntryParts {
  return { keys, remBase, source, convert, made: new Map() }
}

/** The parts of the sheet entry `entry`; undefined for any other object, and for an entry with nothing to resolve. */
export function readEntryParts(entry: object): EntryParts | undefined {
  return partsByEntry.get(entry)
}

/** Remembers that `entry`, the object an app is given for a sheet entry, has `parts`. */
export function setEntryParts(entry: object, parts: EntryParts): void {
  partsByEntry.set(entry, parts)
}

/**
 * `made`, what was made of the entry `entry` (a copy, or what the plugins gave), keeping its parts: with
 * `transform` each style resolved from them goes through it too. Returns `made`, or a copy of it where it
 * is `entry` itself and `transform` would change what `entry` resolves to for everyone.
 */
export function keepEntryParts(
  made: NativeStyleObject,
  entry: NativeStyleObject,
  transform?: (style: NativeStyleObject) => NativeStyleObject
): NativeStyleObject {
  const parts = partsByEntry.get(entry)
  if (parts === undefined) return made
  if (transform === undefined) {
    partsByEntry.set(made, parts)
    return made
  }
  const own = made === entry ? { ...made } : made
  const { keys, remBase, source, convert } = parts
  partsByEntry.set(
    own,
    createEntryParts(keys, remBase, source, (declarations) => transform(convert(declarations)))
  )
  return own
}
