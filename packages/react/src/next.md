# next.tsx

Build: client (`'use client'`). The deprecated entry `@umber-style/react/next`, kept until 1.0 (#248).

## What it does

Exports the names it exported before `StyleRegistry` moved to `@umber-style/next`: the component
`StyleRegistry` and the types `StyleRegistryProps` and `UmberCache`. Each is marked `@deprecated` (import
from `@umber-style/next`; this entry is removed in 1.0). The component is a thin wrapper over the
implementation in `./registry`, with one addition: in development it warns once.

## Why it exists

`StyleRegistry` was in this entry through 0.19 and moved to its own package in 0.20 so that `next` is a peer
of that package alone. Removing the entry broke every app that imported it, so the owner decided (2026-12-20) to
keep it working and deprecated until 1.0, with `next` an optional peer of the binding again until then.
`@umber-style/next` stays the recommended home and never warns.

## The logic

```mermaid
flowchart TD
  render["deprecated StyleRegistry renders"] --> warned{"warned already?"}
  warned -->|yes| impl
  warned -->|no| dev{"isDevelopment()?"}
  dev -->|no, production or test| impl
  dev -->|yes| warn["console.warn(the message), once per program"]
  warn --> impl["the registry of ./registry, same props"]
```

## Decisions

- The warning fires when the deprecated component first renders, not when the module loads: a load-time
  warning would fire in the server build and in every test that only imports the entry. A render means the
  app really uses it.
- Its text is `@umber-style/react/next is deprecated and will be removed in 1.0: install @umber-style/next and
  import StyleRegistry from @umber-style/next instead.`, the same form as the `lengthKeys` warning of the core;
  no prefix, as it names the entry itself.
- The gate is `isDevelopment()` of the core (`NODE_ENV` is `development`), the one the binding's other
  development warnings use: a production build and a test run are quiet, and a bundler that writes
  `process.env.NODE_ENV` drops the branch and the text.
- "Once" is a flag of the module, so once for each program; the tests load the module again to see it.
- It adds no logic: the registry itself is `./registry/StyleRegistry.tsx`, shared with `@umber-style/next`.

## Limits

- Node loads the built file with `require` only, as the registry it wraps: `next` has no exports map.
