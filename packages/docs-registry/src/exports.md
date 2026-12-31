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
  text --> other{"export default, =, * as, namespace?"}
  other -->|yes| fail["throw"]
  other -->|no| names["lists and declarations at a line start"]
  names --> star{"export * from?"}
  star -->|neighbour| text
  star -->|a package| fail
  star -->|none| out["the names, each once"]
```

## Decisions

- A form it does not read throws, so that no name goes missing unseen. A package that needs one adds
  it here.

## Limits

- It is not a parser. A declaration is read when `export` starts its line, which the formatter keeps.
- `export * from` is followed to a `.ts` file of a relative path only.
