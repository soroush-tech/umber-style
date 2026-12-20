# themeValues.ts

## What it does

`walkTheme(theme, visit)` calls `visit(leaf, path)` for each literal in a theme object, where `path` is the
keys that lead to it from the top of the theme. `space: [0, { a: 4 }]` gives `4` the path `['space', 'a']`:
an array adds no key. A negative number is one leaf, the unary minus with its number literal.

## Why it exists

Two rules read the same thing in two ways: `prefer-unit-helpers` wants every string, `no-bare-theme-length`
wants every number under a few keys. One walk, with the path, gives both, so neither has its own idea of
what is "in" a theme.

```mermaid
flowchart TD
  value["value, wrappers off"] --> kind{"type"}
  kind -->|ObjectExpression| props["each Property: its value, the path + the key (spread skipped)"]
  kind -->|ArrayExpression| elements["each element, the same path (holes and spread skipped)"]
  kind -->|Literal| leaf["visit(literal, path)"]
  kind -->|"UnaryExpression minus on a number literal"| leaf
  kind -->|"anything else"| stop["not entered: a call, a function, an identifier, a template"]
  props --> value
  elements --> value
```

## Decisions

- Calls, functions, identifiers and templates are not entered: `px(4)` is already the answer, a function is
  a helper of the theme, and an identifier or a template has no value the syntax tree can read. This is
  why the rules never see a number that a computation makes.
- A minus before something other than a number literal is not a leaf: `-'4'` is not a number.
- What an object or an array holds (its values and their paths) is `childrenOf`, a function beside the walk, so
  the walk itself only decides leaf or not.
- A computed key that is not a literal puts the empty key in the path, which matches no key of a rule.
