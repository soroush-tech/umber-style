# dir.ts

## What it does

`dir({ ltr, rtl })` gives a property a value for each direction: `marginTop: dir({ ltr: 2, rtl: 4 })`. It
returns a marked value of the core (`markValue('dir', values)`), typed as the values it is given, so it goes
wherever they go in a style. The plugin `rtl()` (`index.ts`) writes each side under its `:dir()`, as it is
given; a side left out writes nothing for that direction.

## Why it exists

Some values are not a flip of each other: an icon that sits 2px higher in one script, a negative margin
that only one direction needs. `dir()` says both, and the plugin never flips it.

## The logic

```mermaid
flowchart LR
  start["dir({ ltr, rtl })"] --> given["the sides that are given, undefined left out"]
  given --> mark["markValue('dir', sides)"]
  mark --> inStyle["a value of a style property"]
  inStyle --> core["the core writes each side as text (units)"]
  core --> plugin["rtl(): each side under :dir(ltr) or :dir(rtl)"]
```

## What it guarantees

- A side given as undefined is not part of the value, so the plugin writes nothing for it.
- The result is a value, never a nested style: the core reads it as the marked value it is.

## Limits

- Without the plugin `rtl()` in `configure`, a `dir()` value writes nothing.
- The type is a cast: TypeScript sees the values given, not the marked object, so a function of the theme
  that reads it back sees an object.
- On React Native the `native` member of `rtl()` resolves it to the side of the nearest `Direction` of the binding
  (`nativeFlips.ts`); there, without `rtl()` in `configure`, it stays an object in a style.
