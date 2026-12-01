# vue.ts

## What it does

The entry `@umber-style/rtl/vue`: `Direction` (`vueDirection.ts`). `vue` and `@umber-style/vue` are optional
peers of the package.

## Why it exists

The component of a direction depends on a framework, and the root entry does not: each framework has a
subpath.

## The logic

```mermaid
flowchart LR
  entry["@umber-style/rtl/vue"] --> component["Direction"]
  component --> binding["@umber-style/vue: styled"]
```

## Limits

- Its wrapper's class comes from the default style of the Vue binding, as every styled component's does.
