# react.server.ts

## What it does

Re-exports everything of `react-umber`. It is the file that `umber-style/react` loads under the `react-server` export condition.

## Why it exists

The `exports` map names a file for the condition. The code is the same re-export as `react.ts`: the React binding picks its own server build when it is resolved under the condition.

## The logic

```mermaid
flowchart LR
  cond["react-server condition"] --> file["react.server.ts"] --> u["react-umber"] --> pkg["@umber-style/react"] --> build["its server build: no hook, no context"]
```

## What it guarantees

- Server components import the server build through the same `umber-style/react` path.
