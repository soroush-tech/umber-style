# liveValue.ts

## What it does

The engine side of `useStyleValue`: a value that a style reads through a CSS variable, and the rule that
declares the variable in a document. `createLiveValue(name, initial, unit?)` makes the value,
`writeLiveValue(value, next)` gives it a new number and returns the text to declare, `declareLiveValue(cache,
value)` writes the rule and returns what changes it in place (`set`) and takes it away (`remove`), and
`isLiveValue` tells a value apart. `../style/calc.ts` reads a value as an operand, and the serializer
(`../style/declarations.ts`) writes a value given as a property value, `{ left }`, as its reference, exactly
as `${left}` is: `mergeStyles`, the content memo, `findInvalidValues` and global styles all treat it as a
value, never as a nested style.

## Why it exists

A number that changes on every frame, given to a component as a plain object in `style`, is a class for
each number: one rule written and one removed for each change, and a render for each. A variable lets the
class be written once: the class reads `var(--<prefix>-value-<id>)`, and a change is one declaration set
in place, with no render and no new rule. The bindings (`packages/react/src/hooks/useStyleValue.ts` of React and `packages/vue/src/useStyleValue.ts` of Vue) own the
lifecycle; what both need, the value and the rule, is here, with no framework.

## The logic

```mermaid
flowchart TD
  make["createLiveValue(name, initial, unit)"] --> text{"initial is a percentage as text?"}
  text -->|yes| read["number and unit %, isText; a unit argument as well is a TypeError"]
  text -->|no| check
  read --> check{"finite number, and unit '%' or letters?"}
  check -->|no| fail["throw TypeError"]
  check -->|yes| data["own data on the shared prototype: name, reference, unit, isText, current"]
  data --> ref["reference: var(name, initial + unit)"]
  declare["declareLiveValue(cache, value)"] --> page{"the cache has a document?"}
  page -->|no| none["a rule that does nothing: the fallback stands"]
  page -->|yes| element{"style data-style='prefix-values' in the head?"}
  element -->|no| create["make it, with the nonce of the cache, else of the page (readPageNonce), before it is in the document"]
  element -->|yes| insert
  create --> insert["insertRule ':root{name:text;}' in the theme layer, or in none"]
  insert --> handle["set: setProperty on the rule; remove: deleteRule, once"]
  write["writeLiveValue(value, next)"] --> same{"text next: the value isText and next a percentage?"}
  same -->|no| fail
  same -->|yes| finite{"finite?"}
  finite -->|no| fail
  finite -->|yes| text["current = next, return number + unit"]
```

## The data

- A value is an object made from one prototype, `LIVE_PROTOTYPE`, that every value shares: it carries
  `get()` (the number now, or, for a value made from a percentage, the percentage as text: `'40%'`), `toString()` (the reference) and a brand, `Symbol.for('umber-style.live-value')`,
  so that a value made by another copy of the core is told apart too. Its own keys are data only: `name`
  (`--<prefix>-value-<id>`), `reference`, `unit`, `isText` (made from a percentage) and `current`. Making a value makes no function; two values
  share one `get` (the test `holds its data only...`).
- The reference is `var(<name>, <initial><unit>)`, fixed when the value is made: the class that uses it is
  the same whatever the value holds, and with no rule the first number is in effect.
- The rule is `:root{<name>:<text>;}`, wrapped as `@layer <prefix>-theme{...}` when the cache has layers.
  The handle keeps the browser's object of that rule: the inner style rule for `set`, the outer one for
  `remove`, found by its place at that time.

## What it guarantees

- A change (`set`) is one `setProperty` on one rule: no rule is inserted or removed, nothing is parsed.
- The rule goes into a style element of its own, `data-style="<prefix>-values"`, written only with
  `insertRule`: the cache's own element may be written with text nodes, and the two ways of writing never
  share an element (`../cache/sheets.ts`). The cache does not read this element as a page element (its selector names
  `data-style="<prefix>"` exactly).
- The element is made in the document of the cache (an iframe's, for a cache whose sheet is there), with
  the cache's nonce set before it is in the document; for a cache with none, the nonce of the page
  (`readPageNonce` of `documentNonce.ts`), as the cache's own elements take, so that a page under a policy
  with a nonce for each request lets the element in.
- The selector is `:root`, not `:where(:root)`: the cache removes the `:where(:root)` rules that a page sent
  when it declares its own root theme (`../cache/scanStyleText.ts`), and a value's rule must not be one of them.
- `remove` twice does nothing, and a rule that something else deleted first is left as it is.

## Decisions

- A percentage as text (`'10%'`) is accepted as the first value: the unit is read from it (`%`), `get()`
  and the previous value given to a setter function are text as well, as React Native's shared value of a
  percentage is, so one source reads both alike. A set takes a percentage as text (it must be `%`: any
  other text is a `TypeError`) or a number, which keeps the unit. The number stays the one `current`, so
  the declared text is always `<number>%`. A value made from a number takes numbers only.
- The first number is the fallback of the reference instead of a rule that a server sends: a server
  renders many requests with one cache, and a rule there would be named after a tree position that two
  requests share. The fallback is in the class, which every way of server rendering sends already.
- The variable holds the number as the engine writes a number for any custom property, with no unit, unless
  the value is given one. A unit could not be inferred from the property, because the variable is declared
  apart from the rules that read it.
- The rule is in the theme layer, where the other declarations of variables are.
- Rejected: changing the text of a text node of the cache's element (it parses the whole element again),
  and a `style` attribute (the engine renders none on the web).

## Limits

- Without a document (a server) there is no rule: `set` and `remove` do nothing.
- A name is unique only as far as the binding makes it so (a hash of a `useId`).
- A value is not reactive in any framework: what rendered from `get()` does not render again.
