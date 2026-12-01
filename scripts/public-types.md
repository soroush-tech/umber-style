# public-types.mjs

## What it does

The pure part of the public-types check of `smoke-packed.mjs` (#108), with no file access beyond the
reader it is given:

- `readCoreNames(source)`: the names that a declaration file names from `@umber-style/core` or
  `@umber-style/core/internal`, as the core declares them (`Theme as Theme$1` is `Theme`), from named
  imports and from inline `import("@umber-style/core").Name` types.
- `readExportedNames(source)`: the names it exports, from export clauses and exported declarations.
- `findUnexportedCoreTypes(entry, read, { isShallow })`: the names that an entry and the files it reaches
  name from the core and the entry does not export, sorted. Empty when the entry is complete.

## Why it exists

A library that hands our APIs on as a value (`export const keyframes = umber.keyframes`) gets
declarations that name the types of those APIs by the package that declares them. Under pnpm's strict
install a library that depends on `@umber-style/react` alone cannot resolve `@umber-style/core`: its
build fails with `skipLibCheck` off, and its types silently become `any` with it on. TypeScript names a
type through a re-export it can reach, so each package exports every type its declarations name from the
core, and this check fails when one is missing.

## The data

- A package's entries are the `.d.mts` files that its packed `exports` point at. The bundler puts the
  types an entry shares with others in files of their own, which the entry imports as `./x.mjs`.
- An entry's names are those of its own file plus those of every file it reaches by relative imports:
  the types of its API are spread over them. `isShallow` reads the entry alone, for the entries that
  import one type from such a file (the registry of Next.js, the animated driver): they do not export
  what the file names for the other entries.

## The logic

```mermaid
flowchart TD
  entry["entry .d.mts"] --> read["text of the file"]
  read --> names["names imported from the core, or written import(core).Name"]
  read --> rel["relative imports"]
  rel --> shallow{"isShallow?"}
  shallow -->|no| read
  shallow -->|yes| done["stop"]
  names --> union["all names, once each"]
  entry --> exp["names the entry exports"]
  union --> diff["names not exported, sorted"]
  exp --> diff
  diff --> out{"empty?"}
  out -->|yes| ok["passes"]
  out -->|no| fail["smoke-packed fails and lists them"]
```

## Decisions

- A type that a library leaves to inference is not in this check: what the declaration emit prints for it
  depends on what the library can resolve, so `smoke-packed.mjs` builds the fixture
  `fixtures/register-bridge/inferred` under pnpm's install of the tarballs and reads its declarations (step
  5c of `smoke-packed.md`).

- The check is text, not the checker: it runs on the built declarations in a tarball in milliseconds,
  and the proof that a library builds is the register chain (`fixtures/register-bridge`), which the same
  smoke test builds. The two together say that the names are there and that they work.
- It over-asks: a file of types names a core type that only an internal signature uses, and the entry
  then has to export it. Exporting a type is additive and costs nothing at run time.
- The core itself is not checked: it is the source of the names.

## Limits

- Names, not identities: an entry that exports its own type under the name of one of the core (`Theme` of
  the React binding) satisfies it.
- It reads `import { }` clauses and `import("...")` types. A declaration written `import * as core` and
  used as `core.Name` is not read; the bundler does not write one.
- Names that an entry exports through `export * from "./x.mjs"` are not read; the bundler writes an
  explicit list.
