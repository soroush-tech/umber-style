# next.tsx

Build: client (`'use client'`). The entry `@umber-style/react/next`: a placeholder that says where
`StyleRegistry` is (#351).

## What it does

Exports a component `StyleRegistry` that throws when it renders, and the types `StyleRegistryProps` and
`UmberCache` as deprecated names, so that a type import still compiles. It imports types only: no `next`, and
nothing of the binding.

## Why it exists

The registry was in this entry, and `next` was an optional peer of the binding for it alone, so an app with no
Next.js had the peer in its lockfile. The implementation is in `@umber-style/next`. The entry stays so that an
app that still imports it is told where to go.

## The logic

```mermaid
flowchart TD
  import["import '@umber-style/react/next'"] --> quiet["nothing happens"]
  quiet --> render{"StyleRegistry rendered?"}
  render -->|yes| error["throw: import from @umber-style/next"]
  render -->|no| done["nothing"]
```

## Decisions

- An error, not a component that renders its children and collects no style: that would leave a page half
  working, with nothing that says why (decided 2026-12-26, in place of keeping the entry working until 1.0).
- It throws when it renders, not when the module loads: a module that only imports it, or a type import,
  does not fail.
- In development and in production alike.
- The text is `@umber-style/react/next has no StyleRegistry any more: install @umber-style/next and write
  import { StyleRegistry } from '@umber-style/next'.`
- The types are written here: the binding cannot import `@umber-style/next`, which depends on it.

## Limits

- A production build of a framework may show the message in its server log or build output only.
