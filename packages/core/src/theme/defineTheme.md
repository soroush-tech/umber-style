# defineTheme.ts

## What it does

`defineTheme(theme)` makes the token modes of a theme part of it. It walks the theme once, finds the marks
(`variable()`, `fallback()`, `val()`, `asIs()`), writes the dotted path of each into a `$modes` object, joins
the `$modes` the author wrote (the author's entry wins on a path both have), and gives back a copy of the
theme with no mark and no symbol key: plain data, with `$modes` as its last key. It also defines the types
`ThemePath<T>` (the dotted paths of a theme), `ThemeModes<T>` (those paths to mode names) and
`DefinedTheme<T>` (`T & { $modes: ThemeModes<T> }`). The type it returns is `ThemeDefinition<T>`: the theme with no
brand of a mark, and a `$modes` that names each mark's path with its literal mode.

## Why it exists

The first design of the marks kept them as symbol keys, with a memory in the engine for the paths it had
seen marked. A symbol key is lost by `JSON`, `structuredClone` and any merge that copies string keys (a design
studio, an MCP server, a stored or generated theme, a theme sent from a server), and a mode lost that way
fails silently. The modes now live in the theme as plain data under a reserved key, which the engine reads
from each theme it is given (`tokens.ts`); `defineTheme` is the one place where the author's sugar (marks) turns
into that data. Importers: `index.ts` (public API), the bindings and the umbrella, which re-export it.

## The logic

```mermaid
flowchart TD
  start["defineTheme(theme)"] --> shape{"a plain object?"}
  shape -->|no| te1["TypeError: takes a theme"]
  shape -->|yes| own{"$modes, when there is one: a plain object whose every value is a mode?"}
  own -->|no| te2["TypeError: names the entry, or says $modes is read as an object"]
  own -->|yes| walk["copyNode(theme, path): each container is copied with its own descriptors"]
  walk --> mark{"the container has a MODE_MARK?"}
  mark -->|yes| rec["modes[path] = its mode (the root is the empty path)"]
  mark -->|no| keep["nothing recorded"]
  rec --> cyc{"a container under copy met again? (a cycle)"}
  keep --> cyc
  cyc -->|yes| same["the copy under way: the cycle is kept"]
  cyc -->|no| drop["the mark and the top-level $modes are dropped from the copy; every other member is copied, a value that is a container walked"]
  drop --> join["$modes = marks, then the author's entries (current names)"]
  same --> join
  join --> done["the copy, with $modes last"]
```

## The data

The result is an object with the prototype of the theme and the same members, each with its descriptor, so
a helper that is not enumerable (a function on `breakpoints`), a getter, a symbol key of the author and a
hole of an array stay. Containers (arrays and plain objects) are copied; anything else (a function, a class
instance, a string) is kept as it is. `$modes` is `{ [dotted path]: current mode name }`.

## What it guarantees

- No `MODE_MARK` is left on any container of the copy, and the theme given is not changed: its marks stay,
  so an object the author shares between two themes is not touched.
- The paths of the marks are those of the copy: an object shared under two paths is recorded under both.
- The author's `$modes` wins on a path both have, old names are read as the current ones, and the result
  survives `JSON.stringify`/`JSON.parse` and `structuredClone` with the same classes and declarations.
- It is idempotent: a defined theme gives back an equal theme.
- It throws a `TypeError` for something that is no plain object, for a `$modes` that is no plain object,
  and for an entry that is no mode name (a typo such as `'asis'` would otherwise be dropped in silence).

## Decisions

- **The types.** `ThemePath<T>` is the union of the dotted paths of `T`, six levels down (`PathDepth`), an
  item of a list as `${number}`, no path through a function or a primitive, and never the key `$modes`.
  `ThemeModes<T>` is a mapped type over it, every path optional: a path the theme does not have is an excess
  property, a name that is no mode an error. Two overloads, because one signature cannot both check the
  `$modes` the author wrote against the theme (`T extends { $modes: ThemeModes<T> }`) and accept a theme with
  none (a weak-type constraint refuses a theme that shares no key with it). The cost is measured by the
  type-cost fixture of the React binding (`docs/typed-styles.md`). Rejected: `Record<string, Mode>`, which
  checks no path; kept as the fallback if a theme ever costs too much.
- **The type writes the marks into `$modes` (#121).** The marks put a brand on a type (`ModeMarked`), and
  `ThemeRefs` used to read it. A theme that is an `interface` has no object to carry marks, so `ThemeRefs`
  now reads `$modes` alone, and `defineTheme`'s type does what its run time does: it walks the marks of the
  type (`MarkEntries`, to `PathDepth` levels, objects only, `any` stopped by a guard because a walk of `any`
  is a cost with no result), takes the brand off every part that has one (`Unmarked`, `Unmark` of
  `tokenMode.ts`), and gives back `clean theme & { $modes: <literal entries> & ThemeModes<clean> }`. The
  literal entries are the mode of each mark by path, and the author's literal `$modes` (the entries that name
  one mode, not the wide `ThemeModes`) wins on a path both have. Because the brand is gone, the result is
  assignable to the type the theme was written as, to a type of optional members, and to an index-signature
  type; arrays and tuples keep their identity. A mark over a mark replaces the earlier one in the type
  (`Unmark<T> & ModeMarked<M>` in `tokenMarks.ts`), as it does at run time. `defineTheme(any)` is `any`.
  Rejected: keeping the brand in the result (a theme could not be assigned to an interface that declares
  another `$modes`), and `ThemeRefs` reading both the brand and `$modes` (two sources of one mode).
- **A copy, not a mutation.** A mark is on the author's object, which may be shared; the theme given is
  left as it is and the copy carries no symbol, so nothing downstream can depend on one.
- **Marks are recorded where the walk meets them, once for each path.** A container met again inside itself
  (a cycle) is not walked again, so its own marks below are recorded once.
- **`$modes` goes last.** The author's position for it is not kept: the key order of a theme is part of what
  `isSameTheme` compares, and one place is simpler than two.

## Limits

- A path deeper than six levels is not named by the type (the runtime reads any depth), and a mark deeper
  than that is not seen by the type: its brand stays, and `ThemeRefs` types it as `variable`.
- A bare mark into an index-signature type (`Record<string, number>`) fails: only a theme through
  `defineTheme` has no brand.
- A class instance, a `Date` or a `Map` in the theme is kept as it is, with no walk into it, so a mark on
  something inside it is not found.
- A `$modes` below the top of a theme is an ordinary key: only the top one is read.
