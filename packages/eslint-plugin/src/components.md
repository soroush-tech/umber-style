# components.ts

## What it does

The few facts about functions that `no-styled-in-render` needs, and any later rule about hooks and
components: whether a node is a function, the name a function is known by, whether it is a hook or a
component by that name, whether it is the callback of `useMemo`, and whether an expression holds JSX.

## Why it exists

The rules read one file with no types, so "a component" is a name and a shape: a name that starts with a
capital letter and returns JSX, or a name that starts with `use` and a capital letter. The tree has no more
to say, and this is the one place that decides it.

```mermaid
flowchart TD
  fn["a function"] --> own{"has its own name?"}
  own -->|yes| name["that name"]
  own -->|no| wrapped["climb through memo(...) and forwardRef(...)"]
  wrapped --> declarator{"the value of a const with a plain name?"}
  declarator -->|yes| name
  declarator -->|no| anonymous["null: a callback, not a component"]
  name --> kind{"use + Capital?"}
  kind -->|yes| hook["hook"]
  kind -->|no| capital{"Capital, and the function returns JSX?"}
  capital -->|yes| component["component"]
```

## Decisions

- A capitalised function that returns no JSX is not a component (`function Make() { return css({}) }`
  is a factory): the name alone is not enough, and the rule marks the functions that return JSX as it reads
  the tree.
- JSX is an element or a fragment, or a condition or `&&`/`||` with one of them as a branch. A `map` that
  returns a list of elements is not read: the function that holds the list still returns JSX somewhere in
  nearly every component, and a component that returns only a mapped list is the one case missed.
- `useMemo` is by name (`useMemo` or `x.useMemo`), as the first argument.
