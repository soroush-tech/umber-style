# structure-check.mjs

## What it does

The pure part of `check-structure.mjs`, with no file or process access: the rules of the source layout
(`packages/packages.md`, "Source layout") as functions from paths and text to lines of problems.

- `findLengthProblems(files, baseline)`: a source file over 500 lines.
- `findOwnIndexImports(files)`: a file that imports the `index.ts` of its own folder.
- `findFolderCycles(files)`: folders that import one another in a cycle.
- `findFolderProblems(files)`: a folder with no `index.ts` or no `README.md`.
- `findStalePaths(pages, exists)`: a path named in a page that does not exist.
- `findStructureProblems(input)`: all five, in that order, empty when there is none.

## Why it exists

Each package's `src` was one flat folder and `cache.ts` alone grew past 2,000 lines
([#95](https://github.com/soroush-tech/umber-style/issues/95)). The layout is a convention, and a
convention that no check keeps is lost with the next file. The decisions are here so that
`structure-check.test.mjs` can test them at 100% without a file (`pnpm test:scripts`); the CLI lists
the files and prints.

## The data

- `files` are `{ path, text }` for every tracked file under `src` of `core`, `react`, `react-native`
  and `vue`, repository-relative with `/`. `text` is read for `.ts` and `.tsx` only; the other files
  count as paths.
- A source file is a `.ts` or `.tsx` file there that is not a test, spec, bench (`*.test.ts(x)`,
  `*.spec.ts(x)`, `*.bench.ts(x)`) or declaration (`*.d.ts`).
- A folder is a directory under `src`, at any depth. The root of `src` is not a folder of the rules: it
  holds the entries.
- The baseline is `scripts/check-structure.baseline.json`: the source files over the limit when the
  guard was added, with their line counts.
- `pages` are `{ path, text }` for `docs/**/*.md` and the Markdown under those `src` folders.

## The logic

```mermaid
flowchart TD
  input["files, baseline, pages"] --> length{"a source file over 500 lines?"}
  length -->|"not in the baseline"| lengthLine["line: over the limit"]
  length -->|"in the baseline, longer than its count"| growLine["line: grew"]
  length -->|"in the baseline, now 500 or less"| shrinkLine["line: remove the entry"]
  length -->|"baseline entry with no source file"| goneLine["line: remove the entry"]
  input --> imports["relative imports, resolved to files"]
  imports --> own{"target is the index.ts of the importer's own folder?"}
  own -->|yes, and the importer is not an index.* file| ownLine["line: own index"]
  imports --> folderEdges["edges between folders, source files only"]
  folderEdges --> cycle{"two or more folders reach one another?"}
  cycle -->|yes| cycleLine["line: cycle, once per group"]
  input --> folders{"each folder has index.ts and README.md?"}
  folders -->|no| folderLine["line: what is missing"]
  pages --> named["code spans that are paths from a folder of the repository"]
  named --> exists{"exists?"}
  exists -->|no| staleLine["line: page, path"]
```

## What it guarantees

- The length rule is an error, and the baseline is a ratchet: a listed file may not grow, a file that is
  not listed may not pass 500 lines, and an entry whose file is down to 500 lines or less, or is no
  longer a source file (moved, split, deleted), fails until it is removed. The list only shrinks.
- A cycle is reported once for each group of folders, whatever its length, with the folders sorted.
- A path is reported with the page that names it.

## Decisions

- The root of `src` is exempt from the own-index rule as well as from the folder rule: its `index.ts` is
  the entry of the package, and its tests import it. In a folder, the files named `index.*` are exempt
  too, since the test of an index has to import it.
- Edges between folders come from source files only, not tests: a test may reach into any folder, and a
  cycle that only a test makes is not a cycle of the code. The root of `src` is not a node, so the
  entries importing folders, and a folder importing `../types`, make no cycle.
- Imports are read with one regular expression over the text, relative specifiers only. A specifier is
  resolved to a file among the files given (`x`, `x.ts`, `x.tsx`, `x/index.ts`, `x/index.tsx`); one that
  resolves to none is not a problem of this check.
- A named path is a code span that starts with a folder of the repository (`packages/`, `docs/`,
  `scripts/`, `bench/`, `e2e/`, `fixtures/`, `.github/`), ends in a file extension and holds no pattern
  character. A bare file name is not checked: in a page it is as often an example as a file.

## Limits

- Imports in a comment or a string that look like one are read as imports.
- A `vi.mock` path, a `require` call and an import with a file extension (`./a.js`) are not read.
- The rule that an import across folders goes through the index of the target is not checked; the checks
  are the ones `packages/packages.md` lists as enforced.
- A path named without its folder (`cache.ts`, `./cache.ts`) is not checked for existence.
