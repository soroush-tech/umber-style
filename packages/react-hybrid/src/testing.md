# testing.ts

## What it does

Re-exports `resetForTests` of the core. It is the entry `@umber-style/react-hybrid/testing`.

## Why it exists

Each binding gives the core's `resetForTests` under its own name, so a test of an app imports it from the
package the app depends on.

## The logic

```mermaid
flowchart LR
  app["import from @umber-style/react-hybrid/testing"] --> file["testing.ts"] --> core["@umber-style/core/testing"]
```

## What it guarantees

- It is the core's function itself (`testing.test.ts`).
