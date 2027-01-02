# readHandler.ts

## What it does

Gives the handler of a marked value (`markValue` of the core) that can resolve it on React Native: one with
`native`, as `dir()` and `keep()` of `@umber-style/rtl` carry. It is a file of its own because both
`nativePlugins.ts`, which resolves the values, and `writtenSides.ts`, which it calls, read it.

## The logic

```mermaid
flowchart LR
  value["a value of a style"] --> marked{"marked, with a handler that has native?"}
  marked -->|yes| handler["the handler"]
  marked -->|no| none["undefined"]
```
