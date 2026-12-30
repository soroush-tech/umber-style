# markedValue.ts

## What it does

`markValue(mark, values)` makes a value of a style that only plugins read: a name of its kind and one value
for each of its variants (`markValue('dir', { ltr: 2, rtl: 4 })`). `isMarkedValue` tells one from any other
value. `MarkedValue` is its type, and the type of what a plugin is given for it, with each value as text. A marked
value may carry a `handler` (the third argument of `markValue`): a `CachePlugin` of its own that the core asks when no
configured plugin read the mark, so that a package can give its values a meaning that works with no plugin.

A handler that does something in the browser beyond the text it returns says so with `hasBrowserEffect: true`. The
core only carries the field and nothing in it reads it. The build of `@umber-style/compiler` does: a class that a
build wrote into a CSS file is never written by the browser's cache, so it gives no plan to a base that is a function
and holds such a value, and the browser runs the function.

A server component runs no code in the browser, so such a handler may also give `browserEffect`: what the server build
of a framework binding renders to start the effect there. Its type is `unknown`, as the core knows no framework; it only
carries it (#394).

It may also compose (the fourth argument, a `ValueComposition`): `carry` and `finish` see whole styles, where a plugin
and a handler see one declaration (`composing.md`). It composes only at the top level of a style, not in a nested
block. Such a value sets the flag `composing.isUsed`, one for every copy of
the core, and keeps its mark and values as text (`readComposedKey`).

## Why it exists

A plugin may need more than one value for one property: `dir()` of `@umber-style/rtl` gives a value for
each direction. The core carries such a value through to the plugins generically, without knowing what it
means: the serializer writes each of its values as the text of a declaration of its property (a number gets
its unit) and hands them to the plugins.

## The logic

```mermaid
flowchart LR
  make["markValue(mark, values)"] --> obj["an object whose prototype holds the mark"]
  obj --> inStyle["in a style object, under a property"]
  inStyle --> merge["mergeStyles, isStyleObject: a value, not a nested style"]
  inStyle --> decl["declarations.ts: each value as text"]
  decl --> plugins["the plugins, as { mark, values }"]
  plugins --> none{"no plugin reads it?"}
  make --> composes{"a carry or a finish?"}
  composes -->|yes| flag["composing.isUsed, and the mark and values as text"]
  flag --> classes["at the top level of a style: composing.ts, carryStyles.ts compose the class"]
  none -->|yes| handler{"a handler?"}
  handler -->|yes| written["its answer, as a plugin's"]
  handler -->|no| nothing["nothing is written for the property"]
```

## What it guarantees

- A marked value is never taken for a nested style (`isStyleObject`) or checked as an invalid value
  (`findInvalidValues`). The memo of contents remembers a composing value, by its mark and values, and no other.
- The mark is on a shared prototype, so a copy made with `{ ...value }` is no longer a marked value.

## Limits

- The style types do not take a `MarkedValue`; a function that makes one for a property (`dir()`) types its
  result as the values it is given.
- A marked value that no plugin reads and that has no handler writes nothing, and with the development checks is
  reported with `console.error` (`createUnreadReporter`, `../dev/devChecks.ts`), naming the property and the mark.
  The core knows nothing of what a handler means: `dir()` and `keep()` of `@umber-style/rtl` carry theirs, so they
  work with no `rtl()` (#129).
- A handler is asked for a value of the marked value it belongs to, only; it is not run over the plugins' result
  again. What it writes under a condition needs a rule: in a step of an animation, which holds no condition, it
  is left out (a step holds no marked value, `keyframes` rejects it).
- React Native reads no plugin of the core: its binding resolves a marked value whose handler has `native`, and
  removes any other when no plugin has `native` (`packages/react-native/src/styled/toNativeStyle.md`), and reports it.
