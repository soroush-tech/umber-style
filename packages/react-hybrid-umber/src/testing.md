# testing.ts

## What it does

Re-exports `@umber-style/react-hybrid/testing`. It is the entry `react-hybrid-umber/testing`.

## Why it exists

`react-hybrid-umber` is the one install for a source on the web and React Native, as the other packages of a
platform are for theirs. The binding is a package of its own (#410): its export conditions are resolved
again from this file.

## The logic

```mermaid
flowchart LR
  app["import from react-hybrid-umber/testing"] --> file["testing.ts"] --> binding["@umber-style/react-hybrid/testing"]
```

## What it guarantees

- The same values and types as the binding, with the same identity, under every export condition.
