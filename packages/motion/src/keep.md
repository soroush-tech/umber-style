# keep.ts

## What it does

The half of `on(trigger, values, { keep })` that keeps the transitions an element already has.
`keepEntry()` gives what `on()` writes in place of `transition`: a composing value of the core
(`markValue` with `carry` and `finish`, `../../core/src/style/composing.md`). Where its style meets the
element's, `finish` writes the joined `transition` lists. `kebab()` is here too, for `trigger.ts`.

## Why it exists

`transition` is one property: a later rule replaces it. Only the engine, which holds the element's
style as an object at the moment the two meet, can write the joined list. The core knows nothing of
transitions.

## The data

A result holds one value under the key `--umber-keep:<its text>`, so two results spread into one object
both stay, and the same result twice is one. The text is the `KeepSpec`: the state, one transition for
each property of `on()`, `reduce`, and `keep` (`true`, or names, full transitions and the items a helper's
result had, with its reduced-motion rule: `'end'`, `'none'`, or null for `transition()`, which has none).
`carry` and `finish` read nothing else, so the core can remember and name a class by it.

```mermaid
flowchart TD
  made["on(..., { keep })"] --> entry["keepEntry: the value under its own key, and the state block"]
  entry --> under{"classes under this one?"}
  under -->|yes| carry["carry: the transition lists of their own blocks, and the key --umber-keep-over"]
  under -->|no| fin
  carry --> fin["finish: the first one that runs joins every value of the style"]
  fin --> walk["walk: each transition of a block of the element is joined"]
  walk --> reduced["beside a list with no reduced-motion list, one is added"]
  reduced --> held{"a list at rest?"}
  held -->|no| nop["the new one under no-preference; reduce: none entries for everyone"]
  held -->|yes| states
  nop --> states["a state whose timing differs from rest gets a block with its own lists"]
```

## The rules

- **Joined list:** what is kept, then what is new, one item for a property, the later item winning. With
  `keep: true` in any value every held item is kept; the lists of the others add to it. A name takes the
  held item of that property, else the timing of `all`.
- **Which blocks:** at-rules, and selectors whose subject is the element (`&:hover`, `[dir=rtl] &`), not a
  pseudo-element or a descendant. A list in a state or at a screen size wins over the one at rest, so
  each is joined.
- **Rest and states:** rest takes the timing of the weakest state that names a property (`toggle`,
  `hover`, `focus`, `active`). A stronger state with another timing gets a list in its own block, unless
  the element has a list for that state, which `walk` has joined.
- **Reduced motion:** the list comes from the element's reduced-motion rule where it has one (a copied
  name or text is not put back over it), else from the list itself, with `0s` for each new item. A state
  block keeps its own list, since it wins over the rest rule; a screen size takes the reduced list at
  rest. With no list held, nothing is written for `reduce`.
- **Once:** `finish` of the first value joins all of them and takes their keys, so the others find theirs
  gone and change nothing. A list that is composed again (a class passed on) lists a property once.
- **Warnings** (development): a transition longhand under `keep`; a name with no held transition, but not
  for a style compiled by itself that holds no list.

## React Native

React Native composes nothing, so in 0.25 it does not join: a result also holds, in a `native` part that
`trigger.ts` adds, the `transition` and the reduced-motion block of `on()` without `keep`, which the binding
reads as it reads that form. The part is a marked value with no handler, its own members hidden: the web
drops a top-level `native` part, and a nested one, which a plain object would turn into a selector, writes
nothing either. The `native` part is not in the spec, so the web's class names do not change.

## Decided, and rejected

- One joint pass, not one `finish` for each value: a `keep` list of a second value would drop what the
  first one added.
- `--umber-keep-over` tells `finish` that the style is over other classes. With layers off the engine
  merges a component and its `style` into one class, `carry` is not called, and a name that is missing on
  an element with no list is not reported.

## Limits

- Only the `transition` shorthand is read, only as a string. Another form (a list of fallbacks, a live
  value) is left as it is, and the new list is written as if none were held.
- On React Native nothing is joined: a state animates as without `keep`, and the binding reports the value
  under `--umber-keep:` as dropped in development. An object holds one `native` part, so another one
  spread into it (a second `keep` result, `on('enter')`, the author's own) replaces this one or is replaced.
  Nested with the development checks, the `native` part is reported as a value that no plugin reads, beside
  the report of the composing value.
