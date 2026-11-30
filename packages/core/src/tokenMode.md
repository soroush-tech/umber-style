# tokenMode.ts

## What it does

The parts of the token modes that `tokens.ts` and `tokenMarks.ts` share, kept out of both so that neither
imports the other and the main entry does not export them: the symbol a mark is kept under (`MODE_MARK`),
the names of the modes as they are read now (`CurrentMode`, `toCurrentMode`), the memory of the marks an
engine has seen (`TokenMemory`, `createTokenMemory`, `learnMark`), and the question whether a mark is
below an object (`hasMarkBelow`).

## Why it exists

A mark has to be written in one place (`tokenMarks.ts`) and read in another (`createTokens`), and the
engine has to remember what the reading found. A file of its own gives the symbol, the memory and the
reading one owner. Importers: `tokens.ts` (the walk of a theme), `tokenMarks.ts` (the symbol and the type)
and `createEngine.ts` (the memory of an engine family).

## The logic

```mermaid
flowchart TD
  node["a node of a theme walked by createTokens, at a path"] --> mark{"a container with an own MODE_MARK?"}
  mark -->|yes| learn["learnMark: memory.marks[path] = mode, memory.parents += each path above"]
  mark -->|no| next["nothing learned"]
  learn --> next
  next --> kept{"mode of the path is val or asIs?"}
  kept -->|yes| below{"memory.parents has the path, or hasMarkBelow(node)?"}
  below -->|yes| walk["walk into it: a deeper mode may change a leaf"]
  below -->|no| stop["stop: everything under it keeps its real value"]
  kept -->|no| walk
```

## The data

`MODE_MARK` is `Symbol.for('umber-style.tokenMode')`: one symbol for every copy of the package that a
build or an install makes, so a mark made by one copy is read by another. The value kept under it is a
`CurrentMode`. `TokenMemory` is `{ marks: Map<dotted path, mode>, parents: Set<dotted path> }`; the root
is the empty path. `parents` holds the paths above each marked path (the root left out), so the walk of
`createTokens` knows an object that is kept has a deeper mode without reading its members.

## What it guarantees

- `readMarks(memory)` gives the marked paths as plain data (dotted path to mode), and `learnMarks(memory,
  marks)` keeps such data in a memory (the old mode names read as the new ones) and says whether it changed;
  `createMarkMemory(marks)` is a memory made from it. They are how marks cross where a theme is sent as
  plain data (`Engine.readMarks`, `Engine.learnMarks`, the browser part of a provider of the server build).
- `readMark(node)` is the one reader of the symbol, exported to `internal` so that nothing duplicates it
  (`crossedTheme.ts` of the React binding uses it to tell a mark from a helper).
- `toCurrentMode` reads `reference`, `inline` and `raw` as `fallback`, `val` and `asIs`, and any other
  mode as itself.
- A memory only grows; a path marked again takes the mark seen last.
- `hasMarkBelow(node)` is false for a leaf, and true when a container inside `node`, at any depth, has a
  mark. It does not count the mark of `node` itself. It is found once for each object, kept weakly, and a
  cycle in the object ends the walk.
- Only arrays and plain objects (a literal, or no prototype) are read for a mark: what `createTokens`
  walks into.

## Decisions

- **One memory for the family, not for each `createTokens`.** `createTokens` is called for each base theme
  and the engine keeps its tokens by theme, so a memory inside it would be lost on the next base theme.
  The engine passes the family's, which all its engines share. Rejected: a memory in a module variable,
  which would make two engines of two apps share marks.
- **A kept object is walked into only when a mode is known below it.** `createTokens` used to stop at a
  `raw` or `inline` object without reading it, which kept `components` (full of functions) free. A mark
  found only by walking would make that walk cost a read of every kept object, so the answer is kept for
  each object (`hasMarkBelow`) and a kept object with no mark below is returned as it is, as before.
- **The mark is enumerable.** Guarantee A is that a spread and `Object.assign` copy it. A non-enumerable
  mark would be dropped by both. The cost is that `Object.getOwnPropertySymbols` shows it, and that a deep
  comparison that reads symbol keys (`toEqual`) sees it; every walk of the engine reads string keys.

## Limits

- A mark of an object is read from the object, so a copy that loses it (a JSON round trip) is read as
  unmarked, and only the memory keeps its modes.
