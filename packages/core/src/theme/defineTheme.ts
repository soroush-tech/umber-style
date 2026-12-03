import {
  MODES_KEY,
  MODE_MARK,
  isContainer,
  readMark,
  readThemeModes,
  toModeEntries,
  type CurrentMode,
  type MarkOf,
  type Unmark,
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

/** `Key` as a dotted path below `Path`. */
type Below<Path extends string, Key> = Key extends string | number
  ? Path extends ''
    ? `${Key}`
    : `${Path}.${Key}`
  : never

/** The keys of `Node` that are walked: its string and number keys, but `$modes` at the top. */
type WalkedKey<Node, Path extends string> = Path extends ''
  ? Exclude<keyof Node, symbol | typeof MODES_KEY>
  : Exclude<keyof Node, symbol>

/** Each mark in `Node` at `Path`, as `[path, mode]`, to `Depth` levels: what `defineTheme` writes into `$modes`. Only objects are walked: a leaf costs one check. */
type MarkEntries<Node, Path extends string, Depth extends unknown[]> = 0 extends 1 & Node
  ? never
  : Node extends object
    ? Node extends (...args: never[]) => unknown
      ? never
      : Depth extends [unknown, ...infer Rest extends unknown[]]
        ? MarkOf<Node> extends infer Mark
          ?
              | ([Mark] extends [never] ? never : [Path, Mark])
              | ChildEntries<[Mark] extends [never] ? Node : Unmark<Node>, Path, Rest>
          : never
        : never
    : never

/** The marks below `Plain`, at `Path`: each member that is an object is walked. */
type ChildEntries<
  Plain,
  Path extends string,
  Rest extends unknown[],
> = Plain extends readonly unknown[]
  ? {
      [Index in keyof Plain]: Plain[Index] extends object
        ? MarkEntries<Plain[Index], Below<Path, Index>, Rest>
        : never
    }[number]
  : {
      [Key in WalkedKey<Plain, Path>]-?: Plain[Key] extends object
        ? MarkEntries<Plain[Key], Below<Path, Key>, Rest>
        : never
    }[WalkedKey<Plain, Path>]

/** `Node` with no brand of a mark at `Path` or below it; a part with no mark in it is kept as it is. */
type Unmarked<Node, Path extends string, Marked extends string> = [
  Extract<Marked, Path | Below<Path, string>>,
] extends [never]
  ? Node
  : Unmark<Node> extends infer Plain
    ? [Extract<Marked, Below<Path, string>>] extends [never]
      ? Plain
      : Plain extends (...args: never[]) => unknown
        ? Plain
        : {
            [Key in keyof Plain]: Key extends symbol
              ? Plain[Key]
              : Unmarked<Plain[Key], Below<Path, Key>, Marked>
          }
    : never

/** What `defineTheme` gives back for `T`: `T` with no brand of a mark, and under `$modes` the modes of its marks joined with the `$modes` `Own` the author wrote, which wins on a path both have. */
export type ThemeDefinition<T, Own = Record<never, never>> =
  MarkEntries<T, '', PathDepth> extends infer Entries extends [string, CurrentMode]
    ? Unmarked<T, '', Entries[0]> & {
        $modes: {
          [Path in Entries[0] | LiteralPath<Own>]: Path extends LiteralPath<Own>
            ? Own[Path]
            : Extract<Entries, [Path, CurrentMode]>[1]
        } & ThemeModes<Unmarked<T, '', Entries[0]>>
      }
    : never

/** The paths of `Own` that name one mode: not those that a `ThemeModes` type gives every path. */
type LiteralPath<Own> = keyof {
  [Path in keyof Own as [TokenMode] extends [Exclude<Own[Path], undefined>] ? never : Path]: true
}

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
 * path. The theme given is not changed.
 *
 * Its type is the theme with no brand of a mark, and a `$modes` that names the path of each mark with
 * its mode (to six levels down), so `ThemeRefs` reads the modes from `$modes` alone.
 */
export function defineTheme<T extends { $modes: ThemeModes<T> }>(
  theme: T
): 0 extends 1 & T
  ? T
  : ThemeDefinition<
      { [Key in keyof T as Key extends typeof MODES_KEY ? never : Key]: T[Key] },
      T['$modes']
    >
export function defineTheme<T extends object>(
  theme: T & { $modes?: undefined }
): 0 extends 1 & T ? T : ThemeDefinition<T>
export function defineTheme<T extends object>(theme: T): unknown {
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
  return copy
}
