# tokenMode.ts

## What it does

The small parts of the token modes that `tokens.ts`, `tokenMarks.ts`, `defineTheme.ts` and `../engine/createEngine.ts`
share, kept out of all of them so that none imports another and the main entry does not export them: the
reserved key of a theme that holds its modes (`MODES_KEY`, `'$modes'`), the symbol a mark is kept under
(`MODE_MARK`), the names of the modes as they are read now (`CurrentMode`, `toCurrentMode`, `isModeName`),
the type a mark adds to the object it marks (`ModeMarked<M>`, a symbol index signature that holds the mode, which only the type of `defineTheme` reads; not exported from the folder index or from the package) with `MarkOf` (the mode of a brand) and `Unmark` (a type without its brand), and the readers of the data: `readMark(node)` (the mark of an object), `readThemeModes(theme)` (the `$modes`
of a theme) and `toModeEntries(modes)` (its entries that name a mode, by their current name).

## Why it exists

The modes of a theme are data that three places write or read: the author (or `defineTheme`) writes
`$modes`, the engine reads it, and the marks are read by `defineTheme` and found, ignored, by the engine.
One file gives the key, the symbol and the readers one owner, so a rule about what `$modes` is (a plain
object under the top key of a plain object) is written once. Importers: `tokens.ts` (the walk of a theme),
`tokenMarks.ts` (the symbol and the type), `defineTheme.ts`, `../engine/createEngine.ts` (the development check of
`$modes`), and the `internal` entry (`readThemeModes`, which the React binding uses to send and merge
`$modes`).

## The logic

```mermaid
flowchart TD
  theme["a theme"] --> plain{"a plain object?"}
  plain -->|no| none["readThemeModes: undefined"]
  plain -->|yes| key{"theme.$modes a plain object?"}
  key -->|no| none
  key -->|yes| modes["readThemeModes: that object, as written"]
  modes --> entries["toModeEntries: each [path, name] whose name is a mode, with its current name"]
  entries --> skip["an entry whose value is no mode is left out, not read"]
  node["a node of a theme"] --> mark{"an array or a plain object with an own MODE_MARK?"}
  mark -->|yes| m["readMark: its mode"]
  mark -->|no| nm["readMark: undefined"]
```

## The data

`$modes` is a plain object of dotted paths to mode names: `{ breakpoints: 'asIs', 'grid.columns': 'val' }`.
The root is the empty path `''`. A path may have a `*` for any one key. The names are the four current ones
(`variable`, `fallback`, `val`, `asIs`) and the three old ones, read as `fallback`, `val` and `asIs`.

`MODE_MARK` is `Symbol.for('umber-style.tokenMode')`: one symbol for every copy of the package that a build
or an install makes, so a mark made by one copy is read by another copy's `defineTheme`. The value kept
under it is a `CurrentMode`.

## What it guarantees

- `readThemeModes` gives the object itself (not a copy), so the engine can tell the same `$modes` from
  another by identity.
- `toModeEntries` reads the old names as the new ones and never throws: what is no mode is left out, and the
  development check of the engine says so (`../engine/createEngine.md`).
- `readMark` reads only arrays and plain objects (what `createTokens` walks into); a class instance with a
  mark is not marked.

## Decisions

- **No memory.** The first design of the marks kept, in the engine, the paths it had seen marked, so a theme
  that lost its marks (JSON, a clone, a merge of string keys) kept its modes. That is hidden, order-dependent
  state, and a mode lost the first time failed silently (`@media (min-width: var(--x))`). The modes are in the
  theme, as data, and the engine reads them from each theme it is given. Rejected: the memory, and a symbol
  key that the data layers drop.
- **`$modes` is read from the top of a theme only, and only as a plain object.** An array or a class
  instance there is not read: a rule that needs no guess about shapes.
- **A `$modes` key below the top is an ordinary key.** The reserved key is a property of the theme, not a
  word that no key may ever be.

## Limits

- `readThemeModes` does not check the values: an entry that is no mode is found by `toModeEntries` and the
  engine's development check, not here.
