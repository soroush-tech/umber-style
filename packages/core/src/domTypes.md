# domTypes.ts

## What it does

Five types for the places where the engine's public declarations name the DOM: `PageDocument`, `PageNode`,
`PageStyleElement`, `PageParent` and `PageElement`. Each is the DOM type itself where the project has the DOM lib, and an opaque
`object` where it has none.

## Why it exists

A declaration that names `Document`, `Node`, `HTMLStyleElement` or `ParentNode` fails with `TS2304` in a project with no DOM lib
(React Native) and `skipLibCheck: false` (#130). The engine only hands those values on, so it does not need the
names; it needs the types of the globals that exist.

## The logic

```mermaid
flowchart LR
  name["PageDocument, PageNode, ..."] --> global{"does typeof globalThis have the DOM global?"}
  global -->|yes| dom["the DOM type itself: Document, Node, ..."]
  global -->|no| opaque["object"]
```

## What it guarantees

- Inside this repository (DOM lib on) each type is exactly the DOM type, so the source reads as it did.
- The emitted declarations hold no DOM name: `pnpm smoke:packed` (`scripts/smoke-packed.mjs`, the `nodom` program) type-checks the packed declarations with a `lib` that has none.

## Limits

- Without the DOM lib the types are `object`: a caller there can pass nothing meaningful, and the engine's DOM
  paths are not reachable there anyway.
