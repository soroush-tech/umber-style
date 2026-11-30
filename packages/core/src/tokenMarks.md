# tokenMarks.ts

## What it does

`variable(value)`, `fallback(value)`, `val(value)` and `asIs(value)` mark an object or an array of a
theme with a token mode and give the same object back, typed as the argument (`<T extends object>(value:
T) => T`). The mark covers the object and everything under it until a deeper mark. They are public API of
the main entry, and the bindings re-export them.

## Why it exists

A token mode used to be given away from the theme, in the `modes` and `rawKeys` options of the engine, so
a library or an app that added a non-CSS part to a theme had to register it in a second place. A mark puts
the mode where the part is written. `createTokens` (`tokens.ts`) reads it; this file only writes it.

## The logic

```mermaid
flowchart TD
  start["asIs(value)"] --> obj{"value is an object or an array?"}
  obj -->|no| te1["TypeError: names the mark, says to use modes for a single value"]
  obj -->|yes| ext{"object is extensible?"}
  ext -->|no| te2["TypeError: a frozen or sealed object cannot be marked"]
  ext -->|yes| def["defineProperty(value, MODE_MARK, mode): enumerable, writable, configurable"]
  def --> back["return value"]
```

## The data

The mark is an own symbol-keyed property of the object, `MODE_MARK` (`tokenMode.ts`), with the mode name
as its value. It is enumerable, so a spread and `Object.assign` copy it (guarantee A); the engine's own
merge (`mergeDeep`) copies descriptors, symbols included.

## What it guarantees

- The object given is the object returned, with the same type; it is changed in place, and marked again
  by another mark it takes the mode of the last.
- No mark is a string key: `Object.keys`, `Object.entries`, `Object.values`, `for in` and `JSON.stringify`
  never see it, so no theme key, variable, fingerprint or crossed theme text gets it.
- A value that is no object (a number, a string, a function, `null`, `undefined`) throws a `TypeError`
  that names the mark and says to use `modes` for a single value; a frozen or sealed object throws one
  that says to mark it before it is frozen, or to mark a copy.

## Decisions

- **Precedence is decided by `createTokens`, not here:** the most specific path wins; on one path an entry
  of `modes` beats a mark, and a mark beats `rawKeys`.
- **A mark goes on an object only.** A single number or string cannot carry a symbol key; `modes` is the
  way for those. A wrapper object for a value (`val({ value: 3 })`) was rejected: it would change the
  shape of the theme.
- **The mark is mutated onto the object, not a copy.** A copy would lose the identity that a theme and
  its views are cached by, and `asIs(theme.components)` would not mark the theme's own object.

## Limits

- A frozen theme cannot be marked after the fact.
- A walk that reads only string keys (`Object.keys`, `JSON`) drops the mark of a copy it makes; the engine
  keeps the mode only for a path it saw marked before (`tokenMode.ts`).
