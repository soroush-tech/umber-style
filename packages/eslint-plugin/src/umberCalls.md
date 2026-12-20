# umberCalls.ts

## What it does

`umberCallName(context, node)` says which UmberStyle function a call or a tagged template calls, by the name
the package exports it as, and `isStyledResult(context, node)` says whether an expression makes a styled
component. `callImport(context, node)` gives the import such a call comes from (the one `styled` or
`StyleSheet` of `styled('div')(...)` and `StyleSheet.create(...)`, or the namespace of `U.styled.div(...)`),
for a rule whose suggestion adds to that import; it walks the callee chain and is for a call the other two
have already named. They read the syntax tree and the imports of one file (`findImport`), no types.

| Written                                                                              | `umberCallName`     |
| ------------------------------------------------------------------------------------ | ------------------- |
| `css(...)`, `css\`...\``, `cs(...)`(renamed),`U.css(...)`                            | `css`               |
| `styled('div')`, `styled.div(...)`, `styled.div\`...\``, `U.styled.div(...)`         | `styled`            |
| `StyleSheet.create(...)`, `U.StyleSheet.create(...)`                                 | `StyleSheet.create` |
| any other function imported from UmberStyle                                          | its exported name   |
| a call of a call (`styled('div')({})` as a whole), another package, a local function | `null`              |

## Why it exists

Four rules of #241 act on the same few calls (`styled`, `css`, `keyframes`, `StyleSheet.create`,
`apply`, `useStyleValue`, `transition`), and `styled.div` and `StyleSheet.create` are members of an import,
which `findImport` does not read by design (it reads one name and one member). The rules ask here.

```mermaid
flowchart TD
  node["call or tagged template"] --> target["callee, or tag"]
  target --> direct{"findImport of the target"}
  direct -->|found| name["its exported name"]
  direct -->|no| member{"a plain member: owner.property?"}
  member -->|no| none["null"]
  member -->|yes| owner{"findImport of the owner"}
  owner -->|styled| styled["styled"]
  owner -->|"StyleSheet and create"| sheet["StyleSheet.create"]
  owner -->|else| none
```

## Decisions

- `isStyledResult` climbs the callee chain (`styled('div')(...)`, `styled(A)\`...\``), and answers
  `true`at the first`styled`call. A name that holds a styled component is not followed: a rule that needs
  it reads the`const` itself (`prefer-style-value`).
- A computed member (`styled['div']`) is not a member: it is `null`.
