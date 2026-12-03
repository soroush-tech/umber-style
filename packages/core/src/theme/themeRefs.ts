import type { CurrentMode } from './tokenMode'
import type { TokenMode } from './tokens'

/** What a token that is a variable or a fallback is at run time: the text `var(--name)`. */
type TokenRef = `var(--${string})`

/** The modes that keep the real value of a token. */
type KeptMode = 'val' | 'asIs'

/** The top-level keys whose mode is `asIs` when nothing says otherwise: what `createTokens` has by default. */
type DefaultAsIsKey = 'breakpoints' | 'components'

/** `Mode` by its current name: `reference`, `inline` and `raw` are read as `fallback`, `val` and `asIs`. */
type Current<Mode> = Mode extends 'reference'
  ? 'fallback'
  : Mode extends 'inline'
    ? 'val'
    : Mode extends 'raw'
      ? 'asIs'
      : Mode extends CurrentMode
        ? Mode
        : never

/** Whether `Value` is any mode, not one: a `$modes` that has the path only through the type that defines it. */
type IsWideMode<Value> = [TokenMode] extends [Exclude<Value, undefined>] ? true : false

/** The `$modes` of `T` as it is typed, an optional one (an interface's) included, or never when `T` has none. */
type ModesOf<T> = T extends { readonly $modes?: infer Modes }
  ? [Exclude<Modes, undefined>] extends [never]
    ? never
    : unknown extends Modes
      ? never
      : Exclude<Modes, undefined>
  : never

/** The mode that the literal `$modes` gives the dotted `Path`, or never when it gives none; for a union of `$modes` (several registered themes), the mode of each member. */
type ModeAt<Modes, Path extends string> = [Modes] extends [never]
  ? never
  : Modes extends unknown
    ? Path extends keyof Modes
      ? IsWideMode<Modes[Path]> extends true
        ? never
        : Current<Exclude<Modes[Path], undefined>>
      : never
    : never

/** The mode of a node: the literal `$modes` first, then the one it inherits; for a union of `$modes`, the mode of each member. */
type ModeOf<Inherited extends CurrentMode, Path extends string, Modes> = [Modes] extends [never]
  ? Inherited
  : Modes extends unknown
    ? [ModeAt<Modes, Path>] extends [never]
      ? Inherited
      : ModeAt<Modes, Path>
    : never

/** The dotted path of the member `Key` of the node at `Path`; nothing is tracked when the theme has no `$modes`. */
type ChildPath<Path extends string, Key, Modes> = [Modes] extends [never]
  ? ''
  : Key extends string | number
    ? Path extends ''
      ? `${Key}`
      : `${Path}.${Key}`
    : ''

/** How deep the search below a node that keeps its real value goes. */
type SearchDepth = [unknown, unknown, unknown, unknown, unknown, unknown]

/** Whether a literal path of `$modes` lies below `Node`, at `Path`: it stops `Node` being kept as it is. */
type HasModeBelow<
  Node,
  Path extends string,
  Modes,
  Depth extends unknown[] = SearchDepth,
> = Depth extends [unknown, ...infer Rest]
  ? Node extends (...args: never[]) => unknown
    ? false
    : Node extends object
      ? true extends {
          [Key in keyof Node]: [ModeAt<Modes, ChildPath<Path, Key, Modes>>] extends [never]
            ? HasModeBelow<Node[Key], ChildPath<Path, Key, Modes>, Modes, Rest>
            : true
        }[keyof Node]
        ? true
        : false
      : false
  : false

/** `Node` with its leaves as `Mode` says; an object that keeps its real value is `Node` itself. */
type Refs<Node, Inherited extends CurrentMode, Path extends string, Modes> = Node extends unknown
  ? Apply<Node, ModeOf<Inherited, Path, Modes>, Path, Modes>
  : never

/** The members of `Node` for the mode `Mode` at `Path`. */
type ObjectRefs<Node, Mode extends CurrentMode, Path extends string, Modes> = {
  [Key in keyof Node]: Refs<Node[Key], Mode, ChildPath<Path, Key, Modes>, Modes>
}

/** `Node` in the mode `Mode`: a leaf of `variable` or `fallback` is a reference, everything else keeps its type. */
type Apply<Node, Mode extends CurrentMode, Path extends string, Modes> = Node extends (
  ...args: never[]
) => unknown
  ? Node
  : Node extends string | number
    ? Mode extends KeptMode
      ? Node
      : TokenRef
    : Node extends object
      ? Mode extends KeptMode
        ? HasModeBelow<Node, Path, Modes> extends true
          ? ObjectRefs<Node, Mode, Path, Modes>
          : Node
        : ObjectRefs<Node, Mode, Path, Modes>
      : Node

/** The mode of the whole theme: its `$modes` entry of the empty path, or never. */
type RootMode<Modes> = ModeAt<Modes, ''>

/**
 * The theme `T` as a style function sees it on the web: each token that is a variable or a fallback,
 * a string or a number in `T`, is the text `var(--name)`, and everything else keeps its type: a token
 * of mode `val`, the parts of mode `asIs` (`breakpoints` and `components` by default), booleans,
 * functions, `null` and `undefined`. The mode of a part is the `$modes` entry of its path (a required
 * one, or an optional one that an interface declares), then the mode of the part around it; the old
 * names of the modes are read as the new ones. A mark (`variable()`, `val()`) is read by `defineTheme`,
 * which writes it into `$modes`: a theme that did not go through it has no modes but those of its
 * `$modes`. `$modes` is kept as it is; optional and read-only members, arrays and tuples keep their
 * shape. The `modes` option and `rawKeys` of the engine are not seen. For `any` it is an object whose
 * members are `any`.
 *
 * It is the mapped type itself, with no conditional around it: a declaration that a library emits for a
 * `styled` that it hands on names `ThemeRefs<Theme>`, and keeps the `Theme` that an app declares later,
 * where a type that resolved to an alias of its own would be written out with the members `Theme` has
 * when the library is built.
 */
export type ThemeRefs<T> = {
  [Key in keyof T]: Key extends '$modes'
    ? T[Key]
    : Refs<
        T[Key],
        [RootMode<ModesOf<T>>] extends [never]
          ? Key extends DefaultAsIsKey
            ? 'asIs'
            : 'variable'
          : RootMode<ModesOf<T>>,
        ChildPath<'', Key, ModesOf<T>>,
        ModesOf<T>
      >
}
