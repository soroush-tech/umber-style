import {
  MODES_KEY,
  MODE_MARK,
  isContainer,
  readMark,
  readThemeModes,
  toModeEntries,
  type CurrentMode,
} from './tokenMode'
import type { TokenMode } from './tokens'

/** How deep `ThemePath` goes below the top of a theme: a path longer than this is not named by the type. */
type PathDepth = [unknown, unknown, unknown, unknown, unknown, unknown]

/** The dotted paths of the keys of `T`, to `Depth` levels: a function, a string and a number have none below them. */
type PathsBelow<T, Depth extends unknown[]> = Depth extends [unknown, ...infer Rest]
  ? T extends (...args: never[]) => unknown
    ? never
    : T extends readonly (infer Item)[]
      ? `${number}` | `${number}.${PathsBelow<Item, Rest>}`
      : T extends object
        ? {
            [K in Exclude<keyof T & string, typeof MODES_KEY>]: K | `${K}.${PathsBelow<T[K], Rest>}`
          }[Exclude<keyof T & string, typeof MODES_KEY>]
        : never
  : never

/** The dotted path of each part of a theme (`'palette'`, `'palette.primary'`, `'grid.columns'`), but `$modes`, to six levels down. */
export type ThemePath<T> = PathsBelow<T, PathDepth>

/** The `$modes` of a theme `T`: the mode of the parts it names, by dotted path. A path that `T` does not have is a type error. */
export type ThemeModes<T> = { [P in ThemePath<T>]?: TokenMode }

/** A theme `T` as `defineTheme` gives it back: the same theme, with its modes under `$modes`. */
export type DefinedTheme<T> = T & { $modes: ThemeModes<T> }

/** The copy of `value` that `defineTheme` makes, and the modes found on the way. */
interface Definition {
  /** The modes the marks gave, by dotted path (the root is the empty path). */
  readonly modes: Record<string, CurrentMode>
  /** The copies being made, from the theme down: a container met again is a cycle, and is the copy under way. */
  readonly copying: Map<object, object>
}

/** The copy of `node` without its marks, written at `path`; every mark met goes to `definition.modes`. */
function copyNode(node: unknown, path: readonly string[], definition: Definition): unknown {
  if (!isContainer(node)) return node
  const { modes, copying } = definition
  const known = copying.get(node)
  if (known !== undefined) return known
  const mark = readMark(node)
  if (mark !== undefined) modes[path.join('.')] = mark
  const target: object = Array.isArray(node)
    ? new Array(node.length)
    : Object.create(Object.getPrototypeOf(node))
  copying.set(node, target)
  const descriptors = Object.getOwnPropertyDescriptors(node)
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key as string]
    const isMember = typeof key === 'string' && !(path.length === 0 && key === MODES_KEY)
    if (key === MODE_MARK || (path.length === 0 && key === MODES_KEY)) {
      delete descriptors[key as string]
    } else if (isMember && 'value' in descriptor) {
      descriptor.value = copyNode(descriptor.value, [...path, key], definition)
    }
  }
  Object.defineProperties(target, descriptors)
  copying.delete(node)
  return target
}

/**
 * Makes the modes of a theme part of it. Marks in the theme (`variable()`, `fallback()`, `val()`,
 * `asIs()`) and a `$modes` the author wrote are joined into one `$modes`, by dotted path, and the theme
 * comes back as plain data with no mark and no symbol key: it survives `JSON.stringify`, `structuredClone`
 * and any merge that copies string keys. An entry the author wrote on a path wins over a mark on that
 * path. The theme given is not changed; its shape and its type are kept, with `$modes` added.
 */
export function defineTheme<T extends { $modes: ThemeModes<T> }>(theme: T): DefinedTheme<T>
export function defineTheme<T extends object>(theme: T & { $modes?: undefined }): DefinedTheme<T>
export function defineTheme<T extends object>(theme: T): DefinedTheme<T> {
  if (!isContainer(theme) || Array.isArray(theme)) {
    throw new TypeError('defineTheme takes a theme: an object made by a literal.')
  }
  const own = readThemeModes(theme)
  if (theme[MODES_KEY] !== undefined && own === undefined) {
    throw new TypeError(
      `defineTheme reads $modes as an object of dotted paths to modes ({ breakpoints: 'asIs' }), and got ${typeof theme[MODES_KEY]}.`
    )
  }
  const entries = toModeEntries(own)
  const invalid = Object.keys(own ?? {}).find((path) => !entries.some(([key]) => key === path))
  if (invalid !== undefined) {
    throw new TypeError(
      `defineTheme reads $modes["${invalid}"] as a mode (variable, fallback, val or asIs), and got ${String(own?.[invalid])}.`
    )
  }
  const definition: Definition = { modes: {}, copying: new Map() }
  const copy = copyNode(theme, [], definition) as Record<string, unknown>
  copy[MODES_KEY] = { ...definition.modes, ...Object.fromEntries(entries) }
  return copy as DefinedTheme<T>
}
