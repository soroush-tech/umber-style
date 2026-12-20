# ast.ts

## What it does

The small readings of the syntax tree that every rule shares, so no rule writes its own: `unwrap` takes
the wrappers off an expression, `asObject` says whether it is an object, `propertyName` reads the name a
property is written with, and `importedName` reads the name an import specifier takes from its package.
`Node` and `NodeOf<'Type'>` are the types of the nodes (ESTree, taken from ESLint's own types, so the
package needs no types of its own).

## Why it exists

The same tree arrives from ESLint (the parser of the project) and from oxlint, and in TypeScript it holds
nodes that ESTree's types do not list. A theme is very often `{ ... } as const` or `{ ... } satisfies
Theme`: a rule that did not look through the wrapper would miss most of the themes of a TypeScript app.

```mermaid
flowchart TD
  node["expression"] --> wrapper{"TSAs, TSSatisfies, TSNonNull, TSTypeAssertion, parentheses?"}
  wrapper -->|yes| inner["its expression, again"]
  inner --> wrapper
  wrapper -->|no| result["the node"]
  result --> object{"ObjectExpression?"}
  object -->|yes| asObject["asObject: the object"]
  object -->|no| none["asObject: null"]
```

## Decisions

- The wrappers are matched by their `type` string, not by the types: they are not in ESTree, and ESLint run
  with a TypeScript parser and oxlint both give them these names.
- A computed key that is a literal (`['space']`) is read as its text; a computed key that is anything else
  has no name (`null`), and a rule that walks keys treats it as a key that matches nothing.
- `unwrap` and `asObject` are tested with hand-made nodes: the default parser of ESLint reads no
  TypeScript, so `loading.test.ts` proves the same through oxlint, on a real `as const` and `satisfies`.
