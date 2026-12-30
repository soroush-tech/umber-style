# index.server.ts

## What it does

Re-exports everything of `@umber-style/react`. It is what `@umber-style/react-hybrid` loads under the `react-server` condition.

## Why it exists

The `exports` map names a file for the condition, and the condition also swaps the types to `shared.server.ts`. The React binding picks its own server build when it is resolved under the condition, so this file needs no logic.

## The logic

```mermaid
flowchart LR
  cond["react-server condition"] --> file["index.server.ts"] --> pkg["@umber-style/react"] --> build["its server build: no hook, no context"]
```

## What it guarantees

- Server components import the server build through the same `@umber-style/react-hybrid` path.
- The React Native binding is not reachable under this condition: it has no server build.
