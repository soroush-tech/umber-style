# check-structure.mjs

## What it does

Reads the files of the repository, hands them to `findStructureProblems` of `structure-check.mjs`, and
prints what it returns. Run with `pnpm check:structure`; the pre-commit hook and the `lint` job of CI run
it. It exits 1 with one line for each problem, and 0 with a count of the files it read.

## Why it exists

The source layout of `core`, `react`, `react-native` and `vue` (`packages/packages.md`, "Source layout")
needs a check that fails when a file grows past 500 lines, a file imports its own folder's index, folders
import one another in a cycle, a folder has no `index.ts` or `README.md`, or a page names a file that is
not there ([#96](https://github.com/soroush-tech/umber-style/issues/96)). The rules are in
`structure-check.mjs`, which has the tests; this file only reads and prints, so it has none.

## The data

- The files are those of `git ls-files --cached --others --exclude-standard` that exist: tracked and new
  files, never an ignored one (`node_modules`, `dist`).
- A path a page names that git ignores (`git check-ignore -q`: a build output such as `dist` or a
  generated report) is not checked for existence: it is there after a build and absent in a fresh
  checkout, and the check must pass in both. A stale path that git does not ignore still fails.
- `scripts/check-structure.baseline.json` maps each source file that was over 500 lines when the guard
  was added to its line count. It is read as it is; the script never writes it.

## The logic

```mermaid
flowchart LR
  git["git ls-files"] --> sources["files under src of the four packages"]
  git --> pages["docs/, sidecar Markdown and reference pages"]
  base["check-structure.baseline.json"] --> rules
  sources --> rules["findStructureProblems"]
  pages --> rules
  rules --> found{"any problem?"}
  found -->|yes| fail["print each line, exit 1"]
  found -->|no| pass["print the count, exit 0"]
```

## Decisions

- The baseline is edited by hand: an entry is removed in the commit that brings its file under the
  limit, which is the check's own instruction when the file is smaller. No flag writes it, so the list
  cannot grow by running a command.

## Limits

- It runs from the repository, not from a packed tarball: the layout is a rule of the source.
