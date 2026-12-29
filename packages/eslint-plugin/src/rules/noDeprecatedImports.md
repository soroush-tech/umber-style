# noDeprecatedImports.ts

## What it does

`no-deprecated-imports` reports a module source that is a deprecated entry of UmberStyle: in an
`import` (also `import type`, which the TypeScript parser of oxlint reads), an `export { } from`, an `export * from`, and a dynamic `import()`
with a string literal. The report is at the source string, and the fix writes the replacement in
its place, keeping the quotes. In `recommended` and `strict`, and in the oxlint preset.

## Why it exists

An entry that goes in 1.0 is one to move off. The one listed, `@umber-style/react/next`, holds a
`StyleRegistry` that throws when it renders (#351). The rule says it where the code is written and in CI,
and the fix makes the move, so nothing is left to find when a page renders or the entry goes.

```mermaid
flowchart TD
  node["import, export from, export * from, import()"] --> literal{"source is a string literal?"}
  literal -->|no| skip["skipped"]
  literal -->|yes| listed{"source is a key of DEPRECATED?"}
  listed -->|no| skip
  listed -->|yes| report["report the source; fix: the replacement in the same quotes"]
```

## Decisions

- **One table, one line per entry** (`DEPRECATED`): a later deprecation is a line, with where it is
  removed and what replaces it, and the message and the fix come from it.
- **The source is matched whole.** `umber-style/react/next`, the subpath of the umbrella, is not the
  deprecated entry and is left alone; so is a source that only starts with a listed one.
- **A template literal or a variable in `import()` is not read**: a linter with no types cannot know
  its value.
- The own-key test (`Object.hasOwn`) keeps a source called `toString` from being read as an entry.
