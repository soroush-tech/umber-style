# exports.ts

## What it does

Reads the names that an entry of a package exports from its source text, values and types, and the
source files that an entry of `package.json` leads to under its conditions.

## Why it exists

The registry has to hold every public export. Importing an entry gives the values only, needs the
platform of the entry (React Native) and gives the names of one condition. The text has all of it.

## The logic

```mermaid
flowchart TD
  entry["an entry of exports"] --> targets["readTargets: the files of every condition"]
  targets --> text["the source without block comments at a line start and line comments"]
  text --> other{"=, * as, namespace, a list taken apart?"}
  other -->|yes| fail["throw"]
  other -->|no| names["lists, declarations and objects taken apart, at a line start"]
  names --> star{"export * from?"}
  star -->|relative file or folder| text
  star -->|a package| fail
  star -->|none| bare{"export default of a name that is not among them?"}
  bare -->|yes| fail
  bare -->|no| out["the names, each once"]
```

## Decisions

- `export default` adds no name. An entry may have one only when it exports the same value by name,
  as `packages/packages.md` asks of a one-function entry.
- A form it does not read throws, so that no name goes missing unseen. A package that needs one adds
  it here.

## Limits

- It is not a parser. A declaration is read when `export` starts its line, which the formatter keeps.
- `export * from` is followed for a relative path only: to its `.ts` or `.tsx` file, else to the `index` of
  the folder. One of a package throws.
- Where an entry of a package has a `types` condition, the test reads that file in place of the
  `default` one beside it, as the compiler does.

`readReexports` is for a source that only exports other modules again: it gives each statement with its
path and names, and undefined for a source with anything else (see `reexports.md`).
