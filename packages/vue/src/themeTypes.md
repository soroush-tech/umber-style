# themeTypes.ts

## What it does

The type `ThemeSet<T>`: the theme set of a provider that was given `themes`, with the whole merged theme of each
name. `types.ts` re-exports it, so it is public as it was.

## Why it exists

`types.ts` holds the public types of the binding and is at its size limit; the set of a provider is a concern of
its own, as `themeTypes.ts` is in the React binding.

## The logic

```mermaid
flowchart LR
  set["ThemeSet"] --> types["types.ts re-exports it"]
  types --> index["index.ts: export *"]
  types --> provider["ThemeProvider.ts: the value of the set key"]
```
