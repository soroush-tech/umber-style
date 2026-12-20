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
  theme["ThemeRefs of T: the members of T"] --> key{"the member"}
  key -->|"$modes"| data["kept as it is"]
  key -->|other| mode["the mode of the member: the $modes entry at its path, else the mode of the part around it, else asIs for breakpoints and components, else variable"]
  mode --> node{"the member's type"}
  node -->|function| fn["kept"]
  node -->|"string or number"| leaf{"mode"}
  leaf -->|"variable, fallback"| ref["var(--name)"]
  leaf -->|"val, asIs"| real["the real type"]
  node -->|"array, tuple, object"| below{"mode val or asIs, and a $modes path below it?"}
  below -->|no| keep["kept as it is"]
  below -->|yes| walk["walked: each member as above, with this mode around it"]
  node -->|other| other["kept: boolean, null, undefined"]
```

## The data

A mode comes from, in this order: the entry of the `$modes` of `T` for the dotted path of the part (only
when the type of that entry is one mode, so the wide `ThemeModes<T>` that `defineTheme` adds names none);
the mode of the part around it. The old names `reference`, `inline` and `raw` are read as `fallback`, `val`
and `asIs`. Paths are tracked only when `T` has a `$modes`. `$modes` is read as `{ readonly $modes?: infer }`,
so a required one, an optional one that an interface declares (#121), and the `$modes` that `defineTheme`
typed from its marks are all read the same way; an optional one whose type is `undefined`, `unknown` or any
mode is no modes. Marks are not read here: `defineTheme` writes them into `$modes` in its type.

## Is a mode below a part?

A part that keeps its real value (mode `val` or `asIs`) is kept as it is, the same type, unless a `$modes` path lies below it: then it is walked, so that path can change the mode of a member. That is read from `$modes` alone: a key of `Modes` that starts with `${Path}.` and whose type is one mode (not the wide `ThemeModes<T>`). It used to be read by walking the members of the theme six levels down, which TypeScript does in full each time it measures the variance of `Refs` to relate two instantiations of `ThemeRefs` (a plain theme type against a `defineTheme` theme): about 2,400,000 instantiations for a design system (#140). Reading `$modes` instead keeps that to about 90,000, and the types are the same.

## What it guarantees

- Optional and read-only members, arrays and tuples keep their shape; `$modes` is kept as it is.
- A part kept as it is stays the same type (a function, a class instance), not a copy of its members.
- It is one mapped type, written directly as the alias and not inside a conditional: a declaration that a
  library emits for a `styled` it hands on names `ThemeRefs<Theme>` and keeps the `Theme` an app declares
  later. A type that resolved to an alias of its own was written out with the members `Theme` had when the
  library was built (the register chain of `fixtures/register-bridge` caught it).
- For a union of `$modes` (a `Theme` of several registered themes, or a union of interfaces), a path is read
  in each member and the modes are joined: a part is kept as it is only where every member keeps it, and
  where they differ it is typed as the union of both.

## Decisions

- **`$modes` is the one source of a mode (#121).** `ThemeRefs` used to read the brand of a mark as well,
  which an interface has no way to carry. It now reads `$modes` alone, and `defineTheme`'s type writes the
  marks into it (`defineTheme.md`), so a theme from an object and one from an interface are read by one path.
  Rejected: reading both the brand and `$modes`, which gave a mode two sources.
- **`any` is an object of `any`.** `ThemeRefs<any>` has members that are `any`; a check for `any` before
  the mapping would make the alias a conditional, which is the emit problem above.
- **The bindings keep the theme out of inference** (`NoInfer<ThemeRefs<T>>` in their signatures): inferring
  the names of a sheet walked the whole theme and cost about 600,000 instantiations for one call.

## Limits

- The `modes` option and `rawKeys` of the engine are not seen by the type: only `$modes` is. A
  token given a mode there is typed by the mode of its part in the theme.
- A mode on one item of an array (`'space.1'`) is typed by the mode of the array; literal paths
  below a part that is `val` or `asIs` by default (`breakpoints`, `components`) are read.
- A mark on a theme that did not go through `defineTheme` is not read: it is typed as `variable`, which is
  what the engine does with a mark it has not read.
- A mark deeper than `defineTheme`'s six levels is not written into the type of `$modes`.
- An optional `$modes` that an interface declares is not checked against a theme object given as the
  interface; a library that ships complete themes declares the required form.
- A CSS-wide keyword (`inherit`) as a token is typed as a reference, though the engine writes it as it is.
- Inside a function generic over the theme (`<T extends Theme>`), the members of `ThemeRefs<T>` are not
  resolved: annotate with a theme that is not generic.
- A mode key below a part is looked for in `$modes`, not in the theme, so it counts wherever it is: a mode key under a function-valued node counts as below (the function itself is still kept; no cap on depth, no check that the path exists in the theme, and a key whose value is not a mode, an invalid string, counts). None of this occurs in a theme from `defineTheme`, whose `$modes` names real paths with real modes.
