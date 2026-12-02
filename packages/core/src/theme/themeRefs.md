# themeRefs.ts

## What it does

Declares `ThemeRefs<T>`: the type of a theme as a style function of a web binding sees it. At run time a
token is `var(--name)`, so the type says the same: a token of mode `variable` or `fallback`, a string or a
number in `T`, is `` `var(--${string})` ``, and everything else keeps its real type (a token of mode `val`,
the parts of mode `asIs`, booleans, functions, `null`, `undefined`). `theme.space[1] * 2` on it is a type
error, where on the real type it compiled and produced `NaN`. It is type only: no code, nothing at run time.

## Why it exists

The engine already hands a style function a view with references (`tokens.ts`), but the bindings typed it
as the real theme, so arithmetic on a token compiled (#11). One type, written once beside the engine,
serves the React and Vue bindings; React Native gives a style function real values, so it does not use it.

## The logic

```mermaid
flowchart TD
  theme["ThemeRefs of T: the members of T, but the mark's own member"] --> key{"the member"}
  key -->|"$modes"| data["kept as it is"]
  key -->|other| mode["the mode of the member: literal $modes at its path, else its mark, else the mode of the part around it, else asIs for breakpoints and components, else variable"]
  mode --> node{"the member's type"}
  node -->|function| fn["kept"]
  node -->|"string or number"| leaf{"mode"}
  leaf -->|"variable, fallback"| ref["var(--name)"]
  leaf -->|"val, asIs"| real["the real type"]
  node -->|"array, tuple, object"| below{"mode val or asIs, and no mark and no literal $modes path below?"}
  below -->|yes| keep["kept as it is"]
  below -->|no| walk["walked: each member as above, with this mode around it"]
  node -->|other| other["kept: boolean, null, undefined"]
```

## The data

A mode comes from, in this order: the entry of the literal `$modes` of `T` for the dotted path of the part
(only when the type of that entry is one mode, so the wide `ThemeModes<T>` that `defineTheme` adds names
none); the mark of the part (`ModeMarked`, `tokenMode.ts`, a symbol index signature: `variable()`, `fallback()`, `val()` and `asIs()`
add it to the type of what they mark; the key of the mark is the symbol or that index signature, `IsMarkKey`); the mode of the part around it. The old names `reference`, `inline`
and `raw` are read as `fallback`, `val` and `asIs`. Paths are tracked only when `T` has a `$modes`.

## What it guarantees

- Optional and read-only members, arrays and tuples keep their shape; `$modes` is kept as it is.
- A part kept as it is stays the same type (a function, a class instance), not a copy of its members.
- It is one mapped type, written directly as the alias and not inside a conditional: a declaration that a
  library emits for a `styled` it hands on names `ThemeRefs<Theme>` and keeps the `Theme` an app declares
  later. A type that resolved to an alias of its own was written out with the members `Theme` had when the
  library was built (the register chain of `fixtures/register-bridge` caught it).

## Decisions

- **The brand is a symbol member, not a string key.** A mark is an own symbol-keyed property at run time;
  the type mirrors it, so the type of `val({ ... })` says what the object is. Rejected: a string key, which
  would show in a theme's keys and in `keyof`.
- **`any` is an object of `any`.** `ThemeRefs<any>` has members that are `any`; a check for `any` before
  the mapping would make the alias a conditional, which is the emit problem above.
- **The bindings keep the theme out of inference** (`NoInfer<ThemeRefs<T>>` in their signatures): inferring
  the names of a sheet walked the whole theme and cost about 600,000 instantiations for one call.

## Limits

- The `modes` option and `rawKeys` of the engine are not seen by the type: only `$modes` and marks are. A
  token given a mode there is typed by the mode of its part in the theme.
- A mode on one item of an array (`'space.1'`) is typed by the mode of the array; marks and literal paths
  below a part that is `val` or `asIs` by default (`breakpoints`, `components`) are read.
- A marked tuple is typed as an array of its items (a mark is an intersection, which a mapped type does
  not read as a tuple).
- A CSS-wide keyword (`inherit`) as a token is typed as a reference, though the engine writes it as it is.
- Inside a function generic over the theme (`<T extends Theme>`), the members of `ThemeRefs<T>` are not
  resolved: annotate with a theme that is not generic.
- The search for a mark or a literal path below a part that is `val` or `asIs` goes six levels down.
