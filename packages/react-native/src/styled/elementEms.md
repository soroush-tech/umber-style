# elementEms.ts

## What it does

`createElementEms(remBase, name, isProvider)` gives the function `styled.ts` calls as the last step of a
render: it turns the lengths in `em` of the element's styles into points (#283, `../native/em.md`).

## Why it exists

The size an `em` is relative to is the element's final `fontSize`, else the text size above, which is known
only at render and lives in React context. `../native/em.ts` holds the arithmetic and knows no React; this
file reads the size for it and names the component in the warning.

## The logic

```mermaid
flowchart TD
  list["the styles of the element, flat"] --> marked{"one is marked as holding an em?"}
  marked -->|"no"| same["the list as it is, no context read"]
  marked -->|"yes"| provider{"does the component provide the text scope?"}
  provider -->|"yes"| scope["the scope it has read"]
  provider -->|"no"| read["use(TextScopeContext)"]
  scope --> resolve["resolveEms against its fontSize, else remBase with a warning"]
  read --> resolve
```

## What it guarantees

- A list with no em is returned as it is, and nothing is read or made for it.
- For a `Pressable` with a `style` function, the context is read in the `Pressable`'s render, which has the
  same providers above it: no component between the two provides the scope.

## Limits

- The function must run during a render; it is not for an event handler.
