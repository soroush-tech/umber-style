# testing.ts

## What it does

Re-exports `resetForTests` of `@umber-style/core/testing`. It is the file of the subpath `umber-style/testing`.

## Why it exists

The umbrella gives the engine at its root and each binding as a subpath, and the testing entry of the core is an
entry of its own, which only a test imports. It gets a subpath of its own for the same reason: the root must
not carry it.

## The logic

```mermaid
flowchart TD
  a["umber-style/testing"] --> file["testing.ts"]
  file --> core["@umber-style/core/testing: resetForTests"]
```

## What it guarantees

- `resetForTests` is the core's function itself (`pnpm smoke:packed` compares them), so it resets the one
  configuration that every binding of the program reads.
- No code of its own.

## Limits

- The subpath is the same for every platform: a test of an app on React Native or Vue imports the same one.
