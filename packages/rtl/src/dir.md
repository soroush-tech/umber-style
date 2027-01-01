# dir.ts

## What it does

`dir({ ltr, rtl })` gives a property a value for each direction: `marginTop: dir({ ltr: 2, rtl: 4 })`. It
returns a marked value of the core (`markValue('dir', values, handler)`), typed as the values it is given, so it
goes wherever they go in a style. Each side is written under its `:where(:dir())` (no specificity of its own), as it is given and never flipped; a
side left out writes nothing for that direction. A side may be a live value of `useStyleValue`. On React Native it is resolved at a top-level key and in the
items of a `transform` list (`nativeFlips.md`). It works with the plugin `rtl()` (`index.ts`) and without it.
The file also holds what `index.ts` shares with it: the two conditions (`LTR`, `RTL`: `:where(:dir(ltr))` and `:where(:dir(rtl))`), the `:dir(ltr)` that the fallback asks about (`SUPPORTS_DIR`), `toSides` (the pairs of a
`dir()` value) and the `DirectionHandler` type.

## Why it exists

Some values are not a flip of each other: an icon that sits 2px higher in one script, a negative margin
that only one direction needs. `dir()` says both, and nothing flips it. A library that uses it cannot know
whether the app configured `rtl()`, so it must not need it (#129; it replaced the rule of 0.10.1, #123, that
without the plugin it wrote nothing and development said so).

## The logic

```mermaid
flowchart LR
  start["dir({ ltr, rtl })"] --> given["the sides that are given, undefined left out"]
  given --> mark["markValue('dir', sides, DIR_HANDLER)"]
  mark --> inStyle["a value of a style property"]
  inStyle --> core["the core writes each side as text (units)"]
  core --> plugin{"a plugin that reads it?"}
  plugin -->|"rtl()"| sides["each side under :where(:dir(ltr)) or :where(:dir(rtl))"]
  plugin -->|no| handler["the handler of the value"]
  handler --> same{"both sides given and equal?"}
  same -->|yes| plain["one plain declaration"]
  same -->|no| own["each side under :where(:dir(ltr)) or :where(:dir(rtl)), with the fallback"]
```

## The type

Two signatures. The first is the plain one (`dir<T extends string | number>`, returns `T`), so what compiled
before resolves to it as before. The second takes a side that is live (`LiveSide`: anything with `get()`, the
shape of a live value of the web, of a shared and of a derived value), and returns the union of the sides, so
the result goes only where both go. One overload for two sides of different kinds, not one for each shape, so
that a side that is itself `number | live value` is taken. `NoInfer` on the return: without it a side that is
left out is inferred from where the result goes. A side of two different plain kinds (`2` and `'auto'`), an
error before, is now taken as their union.

`Side` (a string, a number or a live value) is exported from the file for `keep()`, which takes the same as
one value; the entry does not export it.

A live value is held as it is. On the web the core writes its reference; on React Native the binding gives the
value itself to the element.

## What it guarantees

- A side given as undefined is not part of the value, so nothing is written for it.
- With `rtl()` the output is the one of 0.10.1: `rtl()` reads the value first, so the handler is not asked, and
  equal sides are written under both conditions. Without it the sides are written the same way, with the same
  conditions and the same `@supports not selector(:dir(ltr))` fallback (`DIR_HANDLER` has the same `conditions`
  and `fallback`), except that equal sides are one plain declaration: nothing is flipped there, so a pair would
  say what one declaration says.
- The handler has `native` too: on React Native the binding calls it, when no plugin has one, to pick the side of
  the nearest `Direction` (`nativeFlips.ts`). It renames no key: that is `rtl()` alone (`nativeSides.ts`).
- The result is a value, never a nested style: the core reads it as the marked value it is. No development
  error, with the plugin or without it.

- With no plugin the rule of a `dir()` value is as strong as the class (`.c:where(:dir(rtl))` is `.c`), so an app's rule
  with one class wins over it in right to left as it does in left to right (#132).

## Limits

- Inside a step of an animation a marked value is not accepted (`keyframes` rejects it), with or without `rtl()`.
- The type is a cast: TypeScript sees the values given, not the marked object, so a function of the theme
  that reads it back sees an object.
- On React Native `css()` and `apply()` leave it an object, as they do with the plugin: it is resolved for a styled
  component and for the entries `useStyle` returns.
