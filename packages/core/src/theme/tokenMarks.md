# tokenMarks.ts

## What it does

`variable(value)`, `fallback(value)`, `val(value)` and `asIs(value)` mark an object or an array of a
theme with a token mode and give the same object back, typed as the argument without a brand it had and
with the mark (`<T extends object>(value: T) => Unmark<T> & ModeMarked<'asIs'>`, and so on for each mode). The mark covers the object and everything under it until a deeper mark. They are public API of
the main entry, and the bindings re-export them. A mark is authoring sugar: only `defineTheme`
(`defineTheme.ts`) reads it, and writes it into the `$modes` of the theme.

## Why it exists

A token mode used to be given away from the theme, in the `modes` and `rawKeys` options of the engine, so
a library or an app that added a non-CSS part to a theme had to register it in a second place. A mark puts
the mode where the part is written; `defineTheme` turns it into data (`$modes`) that goes wherever the
theme goes. This file only writes the mark.

## The logic

```mermaid
flowchart TD
  start["asIs(value)"] --> obj{"value is an object or an array?"}
  obj -->|no| te1["TypeError: names the mark, says to use $modes for a single value"]
  obj -->|yes| ext{"object is extensible?"}
  ext -->|no| te2["TypeError: a frozen or sealed object cannot be marked"]
  ext -->|yes| def["defineProperty(value, MODE_MARK, mode): enumerable, writable, configurable"]
  def --> back["return value"]
  back --> read["defineTheme reads it: the path of the object goes to $modes, the copy has no mark"]
```

## The data

The mark is an own symbol-keyed property of the object, `MODE_MARK` (`tokenMode.ts`), with the mode name
as its value. It is enumerable, so a spread and `Object.assign` copy it before `defineTheme` has run.

## What it guarantees

- The object given is the object returned, with its own type and the mark (`ModeMarked`, a symbol index signature that exists for the compiler only: the type of `defineTheme` reads the mode of a part from it); it is changed in place, and marked again
  by another mark it takes the mode of the last, which the type says too: `Unmark` takes the brand of an earlier
  mark off before the new one is added, so `val(asIs(x))` is `val` in the type and at run time.
- No mark is a string key: `Object.keys`, `Object.entries`, `Object.values`, `for in` and `JSON.stringify`
  never see it.
- A value that is no object (a number, a string, a function, `null`, `undefined`) throws a `TypeError`
  that names the mark and says to use `$modes` for a single value; a frozen or sealed object throws one
  that says to mark it before it is frozen, or to mark a copy.

## Decisions

- **The engine does not read a mark.** A mark found in a theme that did not go through `defineTheme` is
  ignored, and the engine warns in development, naming the path. Reading it would make the modes depend on a
  key that JSON, `structuredClone` and merges of string keys drop, and on the order in which themes were
  read. Rejected: reading the mark and remembering the path in the engine.
- **A mark goes on an object only.** A single number or string cannot carry a symbol key; `$modes` is the
  way for those. A wrapper object for a value (`val({ value: 3 })`) was rejected: it would change the
  shape of the theme.
- **The mark is mutated onto the object, not a copy.** `asIs(theme.components)` marks the theme's own
  object, and `defineTheme` finds it there; the copy it makes has no mark, so the objects that the author
  shares between themes are not changed by it.

## Decisions

- The brand is an index signature over `symbol`, not an optional member under the key of the mark. A type whose
  members are all optional (`interface Layout { gutter?: number }`) is checked for a property in common with what
  is given to it, and `{}` with a brand member has one that it does not share: `asIs({})` failed into a
  `Layout`, with no type argument that worked around it (#120). An index signature is no property, so the check
  does not see it, and the type of `defineTheme` still reads the mode of a part through the key of the mark.
  `ThemeRefs` no longer reads the brand: it reads `$modes`, which `defineTheme` has typed (#121).
- `ModeMarked` stays internal: a library that types its theme names the type it gives (`Layout`), which a mark
  is assignable to, and the mark's result is inferred where it is made.

## Limits

- A marked tuple is an intersection: through `defineTheme` its brand is taken off and it is a tuple again;
  a bare marked tuple is read by `ThemeRefs` as `variable` (`themeRefs.md`).
- A bare mark (one that did not go through `defineTheme`) given where an index-signature type is expected
  (`Record<string, number>`) is still a type error: the brand is an index signature of another key type.
- A frozen theme cannot be marked after the fact.
- A mark is lost by a walk that reads only string keys (`Object.keys`, `JSON`) before `defineTheme` has
  read it: call `defineTheme` on the theme as it is written.
