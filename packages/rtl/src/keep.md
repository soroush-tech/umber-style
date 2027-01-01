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
- On React Native the handler's `native` gives the value as it is given, for either direction. With `rtl()` its key becomes the start or
  the end on the side it names (`nativeSides.ts`). Only `left` and `right` of a
  `textAlign` that the platform swaps are given swapped (`nativeFlips.ts`).
  That holds for a transform list too: the key is a marked value, so `transformNativeStyle` resolves it and never
  runs the flip of `transform` over it (#275). A `dir()` or `keep()` value inside the list is still resolved.

## The type

`keep` is two overloads: one value (`Side` of `dir.ts`, what a side of `dir()` takes: a string, a number or a
live value), and a transform list (`KeepTransformList`, an array of objects whose values are a `Side`, written
structurally because the package imports no framework). The one of the list is the last, which TypeScript reads
where it takes one signature of `keep` (`ReturnType<typeof keep>`). Both return the type they are
given, so a list goes where React Native's `transform` goes (the `native` part of a shared style, a style of
`@umber-style/react-native`) and nowhere a web `transform` (text) goes. Rejected: widening `T` of one signature,
which made the list's type fall back to the constraint and fail against the native `transform`. At run time the list
is held in `values.value`; the core writes no text for it, as only a native handler reads a list.

A live value is held as it is. On the web the core writes its reference, with no unit; on React Native the binding
gives the value itself to the element, and looks for one inside the list of a `keep()` of `transform`
(`liveStyle.md` of `@umber-style/react-native`).

## Limits

- The same as `dir()`: not in a step of an animation, and `css()` and `apply()` of React Native leave it an object.
- The `native` part of a shared style takes no live value: a list of `keep()` that holds one is a type error there,
  as a list written by hand is.
