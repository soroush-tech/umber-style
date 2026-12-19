# tokens.ts

## What it does

`createTokens(theme, options)` turns a theme object into variable references and the declarations that
give them values. It returns `refs` (the theme's shape with `var(--name)` in place of each variable token),
`declare(partialTheme)` (the custom property declarations of a theme or a part of one), `createView(real)`
(the shape of another theme like `refs`), `findNames(paths)` (variable names under dotted paths) and
`registrations` (the `@property` rule of each registered variable). `findMissingPaths` reports option
paths that a theme does not have. `createTokens(theme, options, reportKeyword, reportMark, reportBare)` tells `reportKeyword` (the
development check of an engine) about each variable or fallback token whose mode was asked for and whose value is a CSS-wide keyword,
`reportMark` about a mark found in a theme (`tokenMarks.ts`), which is ignored, and `reportBare` (#222) about a bare
number that `lengthKeys` (not 0) or `timeKeys` gives its unit: `px()` and `ms()` write the unit where the value is, and both options go in 0.19. It reads the modes from the `$modes` of each
theme it walks (`tokenMode.ts`, written by `defineTheme.ts`) and from `options.modes`. It also defines `TokenMode` (the
new names `variable`, `fallback`, `val`, `asIs` and the deprecated `reference`, `inline`, `raw`), `TokenOptions`, `DeepPartial` (with `DeepPartialObject`, what it is of an object) and `Tokens`.

`Tokens.refs` is typed `T`, the theme itself: that type is for plain JavaScript, which reads the references through the engine. What a web style function sees is `ThemeRefs<T>` (`themeRefs.md`), which the bindings apply; this file does not change with it (#11).

## Why it exists

The engine's central idea is that a style reads `var(--palette-primary)`, never the color, so a theme change
is a change of declarations and no style is rewritten. Something must walk the theme once, name each
variable, decide which values are variables and which stay real (breakpoints, functions), and make the
references. That is this file. Importers: `../engine/createEngine.ts` (the whole object), `themeInput.ts` and
`../types.ts` (the types `DeepPartial` and `TokenOptions`), `mergeDeep.ts`, and `index.ts`.

## The logic

```mermaid
flowchart TD
  start["createTokens(theme, options)"] --> keys["asIsKeys = readAsIsKeys(options), else the defaults"]
  keys --> prep["the table of options.modes, registered; the table of theme.$modes"]
  prep --> base["baseTokens = list(theme): walk the base theme"]
  base --> walk["collect(node, path, own table)"]
  walk --> note["a mark on the node: reportMark(path, mode), and it is not read"]
  note --> kept{"isKept(path, own): mode asIs or val, and no mode given deeper, in $modes or in modes?"}
  kept -->|yes| stop["stop: the real value stays"]
  kept -->|no| shape{"node is"}
  shape -->|array| arr["collectArray: each item, path + index"]
  shape -->|"plain object"| objn["collectObject: each key, path + key; the top-level $modes is skipped: data, not a token"]
  shape -->|"string or number"| leaf["collectLeaf: readMode(path)"]
  leaf --> md{"mode"}
  md -->|"variable or fallback"| kw{"the value a CSS-wide keyword?"}
  kw -->|yes| told["no declaration; reportKeyword(path, keyword, name) if modes or a mark asked the mode"]
  kw -->|no| decl["declare: name, path, value, source, isLength"]
  md -->|"asIs or val"| none["no declaration"]
  base --> reg["for each base token: registered syntax by longest path"]
  reg --> prule["registrations[name] = createPropertyRule(token, syntax)"]
  start --> refs["toRefs(theme): a leaf becomes a reference by its mode"]
  refs --> refmode{"mode, and is the value a keyword?"}
  refmode -->|variable| v["var(--name)"]
  refmode -->|fallback| r["var(--name, base value)"]
  refmode -->|"asIs, val, or a keyword"| rv["the value as it is"]
```

`readExplicit(path, own)` takes the longest path that has an entry in the `$modes` of the theme (`own`) or in
`modes` (the root, the empty path, has `$modes` only); at one length an entry of `$modes` comes before an
entry of `modes`, an exact path before a pattern, and of two patterns the one with fewer `*` wins. Without
either the mode is `asIs` for a top-level key in `rawKeys` (default `breakpoints`, `components`), else
`variable`. `rawKeys` is read in one place, `readAsIsKeys` of `tokenOptions.ts`, which takes it through a type of its own so that no code names the deprecated member; everything inside reads the result as `asIsKeys`, and `toLegacyKeys` puts it back into options that are passed on (`../engine/createEngine.ts`). It stays a field of its own and is not folded into `modes`: as an entry it would beat a `*` pattern of `modes` on a top-level key, which `rawKeys` never did. `collect` is split by what it walks (`collectArray`, `collectObject`, `collectLeaf`). Every name of a mode is read as its current one (`toCurrentMode`), and an entry of `$modes` that
names no mode is not read. `own` is the table of the theme that is walked: the base theme's `$modes` for the
base theme, and for any other theme (a partial theme to `declare`, a real theme to `createView`) the entries
of the base theme's `$modes` with the walked theme's own over them, made once for each `$modes` object. A name is `--` plus the
prefix and each key part (`toSegment`: camelCase becomes kebab-case, other characters become `-`). A number
under a length key (default `space`, `sizes`, `radii`, `fontSizes`, `borderWidths`) is declared in px, except 0.
A number at or under a time key (`timeKeys`, dotted paths, default `motion.duration`) is declared in ms, 0 included
(`0ms`: CSS needs the unit on a time), so `var()` of it is a valid duration; the time key is checked first and
it does not mark the token as a length.

## The data

From the tests: `refs.palette.primary` is `var(--palette-primary)`; `refs.space[2]` is `var(--space-2)`;
`refs.fontSizes['x-large']` is `var(--font-sizes-x-large)`; in `fallback` mode with prefix `u`,
`refs.palette.primary` is `var(--u-palette-primary, #0b57d0)`; `declare({ palette: { primary: 'red' } })` is
`{ '--u-palette-primary': 'red' }`. Modes: `variable`, `fallback`, `val`, `asIs`; `reference`, `inline` and `raw` are old
names of the last three. A theme's modes are `{ $modes: { breakpoints: 'asIs', 'grid.columns': 'val' }, ... }`.

## What it guarantees

- `readKept(theme)` lists the parts of a theme that keep their real value (`asIs` or `val`) by dotted path: the
  walk of `declare` records them where it would have skipped them. A set of themes uses it to warn when two
  names differ in such a part.

- The same theme and options give the same names and the same references.
- A function, a boolean and anything that is not a string, a number, an array or a plain object stays as
  it is in `refs`.
- `declare` of a partial theme writes only the variable and fallback tokens it has.
- A `fallback` token's fallback is the base theme's declared value, and none when the base has no such token.
- Only variable and fallback tokens are registered; never val or asIs ones.
- A variable or fallback token whose whole value is `inherit`, `initial`, `unset`, `revert` or `revert-layer`
  (any letter case, white space around it or not) is never declared and its reference is the value as it
  is, whatever `$modes` or `modes` says: the same as `val`. `reportKeyword` is told, with its dotted path, the
  keyword in lowercase and the variable it would have had, only when `$modes` or `modes` asked the mode
  (`readExplicit` is not undefined), each time it is declared: in the base theme when the tokens are made,
  and in any theme given to `declare`. A token with no mode asked, or in `val` or `asIs`, is never told.
  Without `reportKeyword` nothing is told.
- The modes are read from the theme that is walked, every time, and nothing is kept between themes. The longest
  path wins first; on one path the `$modes` of the theme beat `modes`, which beats `rawKeys`. The top-level
  `$modes` is never walked, so it is no token and no variable, and `refs` holds it as it is.
- A mark found in a container (an own `MODE_MARK`) is told to `reportMark` with its dotted path and is not read.
- An entry of `modes` is not taken from the prototype of the options object.

## Decisions

- The `$modes` entries of `DeepPartialObject` accept any mode, not the one a mark gave the path: a nested provider's partial theme may give a marked path another mode (#121).
- `DeepPartial` is a conditional (a function is kept, an object made partial, any other value kept), and its object branch is the alias `DeepPartialObject`. A declaration file writes the result of a conditional that a build evaluates in full: `themeClass(theme: DeepPartial<Theme>)` came out as `(theme: { readonly _theme?: never })`, the members `Theme` has where the package is built, and an app's theme was not assignable to it (`has no properties in common`). The result now carries the alias, so it is written `DeepPartialObject<Theme>` and read again in the app's program. Rejected: making `DeepPartial` itself a mapped type, which changes what it is of `unknown` and of a function, and how a call infers its type parameter (`mergeTheme(undefined, given)`).
- A leaf with a mode given deeper down (in `$modes` or `modes`, by an exact path or a pattern) is not kept even in a
  `asIs` or `val` parent: `hasPathBelow` makes a deeper variable work inside a `val` parent
  (`takes a deeper variable inside a parent that is inline`).
- Patterns with `*` are matched only when at least one exists (a fast path of exact lookups otherwise).
- With no entry in `$modes`, `modes` (or `registered`), `findByPath` and `readExplicit` return at
  once: the paths were joined and looked up for nothing. A kept object is returned as it is, with no read of
  its members (the old `hasMarkBelow` is gone with the marks). A key made only
  of lowercase letters, digits, `_` and `-` is its own segment, without the three rewrites of `toSegment`.
  The names are the same (`names a variable from each key as it did`); the tokens of a theme, which every
  engine of a fresh cache made again, took 30 to 40% less, a cold render of 48 fixed elements from 155 to
  97 us (host).
- **A CSS-wide keyword is decided here, in `collect` and `toRef`,** the two places every declaration and
  every reference of every theme pass, so a keyword in a dark theme is treated as one in the base theme. A
  custom property takes such a keyword as itself (`--x: inherit` takes the parent's value of `--x`), not as a
  value that `var(--x)` puts in a property, so a variable cannot say it. Before 0.9.2 the token was declared
  and the engine only warned; now it is written as itself (val), and the warning is kept for the case in which
  the mode was asked for, which cannot be kept.
- **`asIs` and `val` are two names of one thing here.** The code treats them the same in `isKept` and
  `readMode`; the difference is intent: `asIs` is a part of the theme that is not CSS, `val` a CSS value that is
  written into the rule.
- `registered` is found like `modes`: the most specific path wins and a top-level key covers everything
  under it.

## Limits

- `findMissingPaths` tells only that a dotted path has no match; it does not suggest a fix.
- Only plain objects and arrays are walked; a class instance in a theme stays as it is.
- A theme key that makes the same segment as another (`fooBar` and `foo-bar`) makes the same variable name.
- A walk keeps the objects it is inside of (`ancestors`): one met again is a cycle and is not walked, and its reference is the object itself, as it was before marks.
- The base theme's `$modes` is read when the tokens are made: a `$modes` changed afterwards does not change the
  references already made (a theme is not changed after it is used). Another theme with other `$modes` is
  read with its own.
