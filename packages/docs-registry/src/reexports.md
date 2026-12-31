# reexports.ts

## What it does

Lists the entries of the packages that only export others again: `react-umber`, `vue-umber`,
`react-native-umber`, `react-hybrid-umber` and `umber-style`. A record has the package, the entry and
the import paths its source exports from.

## Why it exists

These packages add no API, so a reference page of theirs would be a second copy of the pages of what
they export. The record says where the names are documented.

## What holds a record

- The source of its entry is only `export ... from` statements, and they name exactly the paths of `of`.
- Each path is a documented entry, or another record, and each name taken by name is one of its names.
- Every entry of the package has a record, each file under a `*` included.

```mermaid
flowchart TD
  record["record: package, entry, of"] --> source{"source only export-from, of the paths in of?"}
  source --> target{"each path documented, or a record?"}
  target -->|record| target
  target -->|page| names["its names"]
```

The hooks are listed here by platform, as their entries differ: a new hook is added to the list, and the
test fails until it is. The names of a hook entry are a part of its target; they are read from its source.
