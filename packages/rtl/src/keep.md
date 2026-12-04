# keep.ts

## What it does

`keep(value)` is a value that is never flipped: `left: keep(0)`. It returns a marked value of the core
(`markValue('keep', { value }, handler)`), typed as the value it is given, so it goes wherever that goes in a
style. It writes one plain declaration, with the value as it is given, for both directions, with the plugin
`rtl()` and without it, at any nesting.

## Why it exists

`rtl()` writes a pair under `:where(:dir())` for a declaration that has a side (`left`, `border-right`). A surface placed by
script, a measured offset or a chevron's border must stay where they are written: `keep()` says so for one
declaration, and a library can use it without knowing whether the app configured `rtl()` (#129).

## The logic

```mermaid
flowchart LR
  start["keep(value)"] --> mark["markValue('keep', { value }, KEEP_HANDLER)"]
  mark --> inStyle["a value of a style property"]
  inStyle --> core["the core writes the value as text (units)"]
  core --> plugin{"a plugin that reads it?"}
  plugin -->|"rtl(): it answers undefined for it"| handler
  plugin -->|none| handler["the handler of the value: [property, value], no condition"]
  handler --> plain["one plain declaration in the rule itself"]
```

## What it guarantees

- The declaration is plain: no direction pair, no fallback, and `rtl()` never sees it again, so it is not flipped.
  The output is the same with `rtl()` and without it.
- No development error.
- On React Native the handler's `native` gives the value as it is given, for either direction (`nativeFlips.ts`).

## Limits

- The same as `dir()`: not in a step of an animation, and `css()` and `apply()` of React Native leave it an object.
