# index.ts

## What it does

The entry of `@umber-style/rtl`. `rtl(options?)` returns the plugin that the default style is configured
with (`configure({ plugins: [rtl()] })`, `CachePlugin` of the core, re-exported here as a type, as `SharedStyleValue` is, which the type of `dir()` names). The cache
gives it each declaration it writes, as a property and a value; for a declaration that differs for the other
side, the plugin returns it twice: as it is written under `:where(:dir(ltr))`, and written for the other side under
`:where(:dir(rtl))`. `rtl()` returns one object for every platform: besides `declaration` for the web it has `native(style, { dir, isAlignMirrored })` and `nativeSides`, the same for the sides only,
which the React Native binding calls (`nativeFlips.ts`), so the package knows no framework and has no peer: it depends on the core alone.
`dir()` (`dir.ts`) is re-exported here, with its type `DirValues`, and `keep()` (`keep.ts`). `RtlOptions` (`switches.ts`, with the
reading of the switches and the name of a plugin, which the React Native plugin shares) holds one boolean
switch for each kind of rule.

## Why it exists

An app with a right-to-left language mirrors its chrome, and switches at run time when the user changes
language. With both directions in one class, the browser picks by the `dir` attribute of the page or of an
area (`Direction`, which each binding exports: it is not in this package): no second set of classes, no render to switch, and the server render and the
hydration are the same for both directions. The core holds only the hook
(`packages/core/src/style/plugins.ts`); what flips is this package.

## The logic

```mermaid
flowchart TD
  start["rtl(options)"] --> switches["switches: each option, or its default (all on but urls)"]
  switches --> named["name: rtl, then each switch that differs from its default"]
  named --> plugin["the plugin: conditions :where(:dir(ltr)), :where(:dir(rtl)); fallback @supports not selector(:dir(ltr))"]
  plugin --> decl["declaration(property, value, selector)"]
  decl --> marked{"a marked value?"}
  marked -->|"mark dir"| sides["each side it has, under its :where(:dir()), as given"]
  marked -->|other| none["undefined: not this plugin's"]
  marked -->|"no, text"| rule{"RULES has the property, and its switch is on?"}
  rule -->|yes| flip["the rule: rename the side (edges.ts) or flip the value (a module per kind)"]
  rule -->|no| same["the pair as it was"]
  flip --> urls{"urls on and the value holds url(?"}
  same --> urls
  urls -->|yes| address["flipUrls (urls.ts)"]
  urls -->|no| ruled
  address --> ruled{"is the property or the text other than it was given?"}
  ruled -->|yes| names{"development, and the selector names a direction? [dir or :dir( in it"}
  names -->|"yes, not told before"| warn["console.warn once for the selector"]
  names -->|no| both
  warn --> both["[property, value, :where(:dir(ltr))] and [flipped property, flipped value, :where(:dir(rtl))]"]
  ruled -->|no| keep["undefined: the declaration stays in the class itself"]
```

## The data

`RULES` maps each property that has a rule to its switch and its rule. A rule takes the pair and returns
the pair to write: `renameEdge` names the property of the other side and keeps the value; `flipValue(f)`
keeps the property and passes the value through one of the modules:

| Switch               | Properties                                                                                                           | Module        |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------- |
| `margin`             | `margin-left`, `margin-right`; `margin`                                                                              | edges, four   |
| `padding`            | `padding-left`, `padding-right`; `padding`                                                                           | edges, four   |
| `inset`              | `left`, `right`; `inset`                                                                                             | edges, four   |
| `border`             | `border-left`, `border-right` and their `-width`, `-color`, `-style`; `border-width`, `border-color`, `border-style` | edges, four   |
| `borderRadius`       | the four `border-*-*-radius` corners; `border-radius`                                                                | edges, radius |
| `float`              | `float`, `clear`                                                                                                     | keywords      |
| `textAlign`          | `text-align`                                                                                                         | keywords      |
| `direction`          | `direction`                                                                                                          | keywords      |
| `boxShadow`          | `box-shadow`                                                                                                         | shadows       |
| `textShadow`         | `text-shadow`                                                                                                        | shadows       |
| `translateX`         | `transform`; `translate`                                                                                             | translate     |
| `backgroundPosition` | `background-position`, `background-position-x`                                                                       | background    |
| `cursor`             | `cursor`                                                                                                             | cursor        |
| `urls`               | any property, after its rule                                                                                         | urls          |

The property is the one the cache writes: kebab-case, as `packages/core/src/style/declarations.ts` names it.

## What it guarantees

- A side is flipped to the other physical side of the same property, never to a logical property.
- Only a declaration that differs for the other side is written under the directions. One of a property of
  `RULES` with nothing to flip (`padding: 12px`, `margin: 0`, `text-align: start`, `cursor: pointer`) stays
  in the class itself, in its place (#285, 2026-12-22).
- The order of the declarations of a class holds in each direction: the core writes a declaration that
  stays in the class under the conditions too, when they hold an earlier one of its family
  (`packages/core/src/style/plugins.md`).
- Two classes keep their order: the rules of a class are written together, and a direction rule is as
  strong as the rule of its class (below), so the class written later wins, flipped or not.
- A direction rule is never stronger than the rule it came from (#132): the conditions are `:where(:dir(ltr))` and
  `:where(:dir(rtl))`, and `:where()` has no specificity, so `.c:where(:dir(rtl))` is `.c` and
  `.c:hover:where(:dir(rtl))` is `.c:hover`. Turning the plugin on never changes which rule wins. The core places the condition
  at the end of the selector, or in front of its pseudo-element; the only `:dir()` outside a `:where()` is the one in
  the fallback's `@supports not selector(:dir(ltr))`, which asks the browser whether it knows `:dir()` (`SUPPORTS_DIR` of `dir.ts`).
- A property that is not in `RULES` stays in the class itself, unless `urls` changes its address. Logical
  properties (`margin-inline-start`, `inset-inline-end`, `border-start-end-radius`) are not in it, and no rule
  turns `start` or `end` into anything (`index.test.ts`).
- A rule whose selector names a direction (`[dir` or `:dir(` anywhere in it, so `'[dir="rtl"] &'` and
  `'&:dir(rtl)'` at any nesting) is flipped like any other, as in 0.10.0, and in development it is warned about
  once for each selector with `console.warn`, when a declaration under it is changed by the plugin (a `scaleX(-1)` or
  a `color` is written the same both ways, so it is not warned about): its value is flipped twice, and `dir({ ltr, rtl })` gives a value per
  direction (#122). The selector is the third argument of `declaration`; the compile that only names a class
  (`&`) is skipped, so a rule is told once. Nothing is warned about in production (`NODE_ENV`), or where there
  is no `process`.
- A `dir()` value is never flipped: each side is written as it is given, and a side left out writes
  nothing. A `keep()` value is not this plugin's: it answers `undefined`, and the handler that `keep()` carries
  writes its one plain declaration, which is never flipped; the output is the same with `rtl()` and without it.
- The same pair always gives the same answer: the cache calls a plugin more than once for a style.
- A switch given as undefined keeps its default.

## Decisions

- Both directions in one class, the browser picking by `:dir()`, rather than a second cache of flipped
  classes: the `dir` attribute is the only switch, at run time too, and server components need no context.
- `:where()` around `:dir()` (0.11.1, #132; 0.11.0 and before wrote a bare `:dir()`): a bare `:dir()` made every direction
  rule one pseudo-class stronger than the rule it came from, so a group's `first-of-type` rule lost to a button's
  `border-radius: 0` and an app's one-class rule lost to a component. With no specificity added, the classes of
  one element keep the order they are written in, and cascade layers order what comes from outside. A browser that reads `:where()` as a forgiving list and does not know
  `:dir()` matches neither condition, and the fallback applies, as before.
- The fallback, `@supports not selector(:dir(ltr))`, gives a browser without `:dir()` the left-to-right
  declarations: a layout that is not mirrored, never a broken one.
- One plugin with switches: the name says the settings in the stamp (`rtl:margin=false,urls=true`), and a
  second `configure` compares plugins by their names.
- `RULES` is a `Map`, so that a property named like a member of `Object.prototype` finds no rule.
- `urls` is off by default: a file name with `left` in it is not always an image of the left side.

## Limits

- The test of the selector is the text `[dir` or `:dir(`: `[direction=...]` matches too. It reads the selector of the rule an author wrote; the conditions of the plugin are never part of it (the core adds them after), so the plugin's own `:where(:dir(` is not mistaken for the author's, and an author's own `:where(:dir(rtl))` is still one. The warning is made
  once for each selector for each `rtl()` call, whatever the property, at the first declaration the plugin changes. A step of an animation has the offset as its selector (`50%`) and a step is flat, so it never names a
  direction.

- Only the properties of the table are read: not the `background` shorthand, `rotate()`, `skewX()`,
  `scroll-margin-*` or `scroll-padding-*`.
- A value held in a token (`var(--shadow)`) is not seen: the plugin is given the reference.
- The rules of two classes have the same specificity, so the class written later wins, as without the plugin.
