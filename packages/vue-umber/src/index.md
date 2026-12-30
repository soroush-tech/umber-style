# index.ts

## What it does

Re-exports `@umber-style/vue`: the Vue binding. It is the entry `vue-umber`.

## Why it exists

`vue-umber` is the one install of its platform: a path of its own for each part, so an app imports only
what it uses. No code of its own.

## The logic

```mermaid
flowchart LR
  app["import from vue-umber"] --> file["index.ts"]
  file --> source["export * of the package of the family"]
```

## What it guarantees

- The same values and types as the package it re-exports, with the same identity, under every export
  condition that package has: the condition is resolved again from this file.
