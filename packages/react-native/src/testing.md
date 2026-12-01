# testing.ts

## What it does

Re-exports `resetForTests` of `@umber-style/core/testing`. It is the file of the subpath `@umber-style/react-native/testing`.

## Why it exists

`configure` is once per program and its options are shared by every binding (`packages/core/src/engine/configuration.md` of the core).
A test of an app that configures its own theme imports `resetForTests` from the binding it tests, so that it
needs no other package, and calls it before each `configure`.

## The logic

```mermaid
flowchart TD
  a["@umber-style/react-native/testing"] --> file["testing.ts"]
  file --> core["@umber-style/core/testing: resetForTests"]
```

## What it guarantees

- `resetForTests` is the core's function itself: it clears the one configuration that every binding of the
  program reads, and unbinds every default style, so a test file of any binding starts clean.
- It throws in production, like the core's. No code of its own.

## Limits

- It is not the root entry's: a production bundle that imports only the root holds none of it.
