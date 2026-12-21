# findImport.ts

## What it does

`findImport(context, node)` says where an identifier was imported from, when the import is from UmberStyle:
the package (`source`), the name the package exports it as (`imported`), and the import that binds it
(`specifier`, `declaration`). It reads three shapes: `createStyle` (also `createStyle as cs`, and
`'createStyle' as cs`), `U.createStyle` where `U` is `import * as U`, and the same two in JSX
(`<ThemeProvider>`, `<U.ThemeProvider>`). For anything else it is `null`. `findVariable` is the scope walk
it is built on, shared with the rules that follow a `const`.

## Why it exists

Every rule acts only on what UmberStyle exports (the epic of the plugin, #238): a `createStyle` of another
library, or a function of the user's own with the same name, is never reported. A test on the name would
be wrong both ways. The binding is the fact, so the rule asks the scope.

```mermaid
flowchart TD
  node["identifier, or object.member"] --> read{"read: a plain name, with or without one member"}
  read -->|neither| none["null"]
  read --> variable["findVariable from the scope of the node"]
  variable --> binding{"an ImportBinding?"}
  binding -->|no| none
  binding --> source{"isUmberSource(source, sources)? not a default import?"}
  source -->|no| none
  source --> kind{"specifier"}
  kind -->|"named, no member"| named["imported = the exported name"]
  kind -->|"namespace, with a member"| space["imported = the member"]
  kind -->|"named with a member, namespace with none"| none
```

## Decisions

- The `sources` setting (#260) is read here, so every rule that goes through `findImport` sees an import
  from a listed module as one from `@umber-style/*`. `no-deprecated-imports` reads the module text itself
  and keeps its own table; `no-inline-style` reads no import.

- A scope lookup, not a text match: a function parameter or a local `const` named `createStyle` shadows the
  import, and is not UmberStyle's.
- Only `import`. A `require` is a call the scope knows nothing about; the plugin's users write ES modules.
- A default import is never matched: no UmberStyle package exports one that a rule needs, and a default
  has no name of its own to compare.
- `U.a.createStyle`, `U['createStyle']` and `createStyle.use` are not `U.createStyle`: one name and one
  member, no more, written plainly.
- The result keeps the declaration and the specifier, because the fix of `prefer-unit-helpers` merges
  into that very import.
