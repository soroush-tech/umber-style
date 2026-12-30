# vue.ts

## What it does

Re-exports everything of `vue-umber`. It is the file of the subpath `umber-style/vue`.

## Why it exists

The path is kept; the platform comes from its umbrella. Vue has no platform switch: one file, one export entry.

## The logic

```mermaid
flowchart LR
  a["import from umber-style/vue"] --> file["vue.ts"] --> umbrella["vue-umber"] --> pkg["@umber-style/vue"]
```

## What it guarantees

- The names of the Vue binding, with the same identity.
- No code of its own.
