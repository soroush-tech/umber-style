# liveValue.ts

## What it does

The engine side of `useStyleValue` and of the `styleValue` of motion: a value that a style reads through a
CSS variable, and the rule that declares the variable in a document. `createLiveValue(name, initial, unit?)`
makes a value of a number (or a percentage as text), `createLiveText(name, initial)` one of CSS text (a
colour, `2rem`, `10px 20px`),
`writeLiveValue(value, next)` gives it a new number or text and returns the text to declare, `declareLiveValue(cache,
value)` writes the rule and returns the `LiveRule`: `set` (the new text), `attach` and `detach` (an element
the variable is written on) and `remove`, and `isLiveValue` tells a value apart. `../style/calc.ts` reads a value as an operand, and the serializer
(`../style/declarations.ts`) writes a value given as a property value, `{ left }`, as its reference, exactly
as `${left}` is: `mergeStyles`, the content memo, `findInvalidValues` and global styles all treat it as a
value, never as a nested style. `readLiveReference(value)` gives that reference as typed text, for code
that builds a value around it (motion's `scrub` writes `calc(<reference> * -<duration>)`) without
stringifying the object.

## Where the variable is written

The value is read by elements, and a write that the browser has to match against every element costs
with the size of the page: a declaration changed in a rule on `:root` made the browser recheck every
element, 6.6 ms on a page of 12,000 elements, while `element.style.setProperty` on the element
that reads it costs about 0.005 ms whatever the page (GitHub #230, #233). So the variable is written on the
elements that read it, through the CSSOM (never a `style` attribute in markup, never from a server), and the rule
on `:root` stays as the fallback:

- `attach(element)` writes the variable on the element at once with the text the value holds, and `set(text)`
  writes every attached element; `detach(element)` and `remove()` take the variable off. An element
  inherits the variable to what is inside it, as the rule on `:root` did to the page.
- The rule on `:root` is written when the value is declared, with the number it holds then, and **changes only
  for a value that is rooted**. A value is rooted when something reads it that is not an element an engine
  binding attaches: a class from `css()`/`apply`/`useStyle` on a plain element, a sheet entry in use, a global
  style or keyframes (`liveClass.ts`: `rootLiveStyle`, `rootLiveRules`), a styled component that renders a component whose
  ref does not reach an element with its class, a name read before it was declared. A value is rooted for good, and rooting
  brings the rule up to date at that moment, so a reader that comes after a set reads the current number.
- While no element is attached to a value, `set` also changes the rule on `:root`, as 0.18 did: a
  reader the engine never saw (a reference written by hand into a plain element's `style`) reads the rule.
  Once an element is attached and the value is not rooted, `set` writes the attached elements only and never
  touches the rule (the fast path). When the last attached element detaches, the rule is brought to the
  number held then, so that reader shows the current number from there on (GitHub #245).

The reading side is `liveClass.ts`; the registry that joins the two by the name of the variable is
`liveRules.ts`. `readAsAttached(read)` runs a read as a styled component's: the styler of the engine
(`../engine/engineStyler.ts`) runs the class of a render in it, so the styles it registers root nothing.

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
  maketext["createLiveText(name, initial)"] --> valid{"one declaration value?"}
  valid -->|no| fail
  valid -->|yes| tdata["same data, current is the text, unit empty; reference: var(name, text)"]
  declare["declareLiveValue(cache, value)"] --> page{"the cache has a document?"}
  page -->|no| none["a rule that does nothing: the fallback stands"]
  page -->|yes| usable["cache.getRules: writes nothing; a refused cache throws"]
  usable --> element{"style data-style='prefix-values' in the head?"}
  element -->|no| create["make it, with the nonce of the cache, else of the page (readPageNonce), before it is in the document"]
  element -->|yes| insert
  create --> insert["insertRule ':root{}' (empty) in the theme layer, or in none, then setProperty(name, text) on it"]
  insert --> handle["handle in the registry by name; set: on each attached element, and on the rule when rooted or none is attached; detach of the last: the rule takes the number now; attach, detach; remove: elements, then deleteRule, once"]
  write["writeLiveValue(value, next)"] --> istext{"a text value?"}
  istext -->|yes| valid
  istext -->|no| same{"text next: the value isText and next a percentage?"}
  same -->|no| fail
  same -->|yes| finite{"finite?"}
  finite -->|no| fail
  finite -->|yes| text["current = next, return number + unit"]
```

## Text and the safety rule

A text value holds one CSS declaration value. The text is written in two places: into the reference
`var(<name>, <text>)` that goes into class rules, and into the `:root` rule of the values sheet. Text that
could end its declaration would escape into the rule around it, so it is checked when a value is made and
on every write (`assertDeclarationValue`), and it is a `TypeError` for:

- anything that is not a string, and a string that is empty or only spaces;
- `;`, `{`, `}`, `!`, a backslash, a line break (a line feed, a carriage return or a form feed) and
  `/*` (an unclosed comment would swallow the closing parenthesis of the reference);
- `<`: a server writes the reference into a `<style>` element of the page, and `</style>` in it would
  close the element and let what follows run as HTML;
- a quote, parenthesis or bracket that is not closed, or closed out of order. Inside quotes nothing else
  counts (a backslash is refused, so a quote cannot be escaped).

The rule goes into a style element of the values with no member of the cache that writes, so
`declareLiveValue` calls `getRules` first: a cache whose options differ from the server's throws there, as at
any other use (`../cache/refusedCache.md`).

The declaration itself never takes the text as text of a rule: `declareLiveValue` inserts `:root{}` empty and
then calls `setProperty(name, text)` on its style, for numbers as well, so there is one path. Both the
refusals and the landing of a valid value are tested. What is not checked is whether the text is a valid
value of the property it is used for: the browser drops an invalid one, as it does for any value.

## The data

- A value is an object made from one prototype, `LIVE_PROTOTYPE`, that every value shares: it carries
  `get()` (the number now, or, for a value made from a percentage, the percentage as text: `'40%'`), `toString()` (the reference) and a brand, `Symbol.for('umber-style.live-value')`,
  so that a value made by another copy of the core is told apart too. Its own keys are data only: `name`
  (`--<prefix>-value-<id>`), `reference`, `unit`, `isText` (made from a percentage) and `current`. A text value has the same keys: `current` is the text, `unit` is empty and `isText` is true, and `get()`
  returns the text. Making a value makes no function; two values
  share one `get` (the test `holds its data only...`).
- The reference is `var(<name>, <initial><unit>)`, fixed when the value is made: the class that uses it is
  the same whatever the value holds, and with no rule the first number is in effect.
- The rule is `:root{<name>:<text>;}` as the browser holds it (inserted empty, the declaration set on it), wrapped as `@layer <prefix>-theme{...}` when the cache has layers.
  The handle keeps the browser's object of that rule: the inner style rule for `set`, the outer one for
  `remove`, found by its place at that time.

## What it guarantees

- A change (`set`) is one `setProperty` on each attached element, and on one rule when the value is rooted
  or no element is attached: no rule is inserted or removed, nothing is parsed.
- A value is never read stale where the engine can see the reader: an attached element is written on each
  set, and an unattached reader (rooted) has the rule in step, brought up to date when it was rooted.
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
- A text value is the same object as a number, told apart by `typeof current`: the keys do not change, so
  every reader of a value (the serializer, the merge, the memo) treats it as a value with no change. Rejected:
  a second brand, which every `isLiveValue` would have to learn. `LiveValue<V>` is widened to `number | string`
  (a percentage is a string already); a number takes no text and text takes no number, as a `TypeError`.
  `useStyleValue` of the bindings still makes numbers and percentages only.
- `isLivePercent` is exported so that motion's `styleValue` and the core agree on what a percentage is.
- The rule is in the theme layer, where the other declarations of variables are.
- A rooted value is rooted for good, and a value that is read by both an attached element and a plain one
  writes both: the rule on `:root` and the elements. Rejected: a count of the readers, which would have to
  see a plain element go away.
- The engine writes the variable on an element from script (the CSSOM, `element.style.setProperty`), after
  mount: the markup never has a `style` attribute, and a strict `style-src` allows a write through the CSSOM
  (2026-12-19, #233: the cost is the point, 0.005 ms against 6.6 ms for a rule on `:root`).
- Rejected: changing the text of a text node of the cache's element (it parses the whole element again),
  and a `style` attribute in rendered markup.

## Limits

- Without a document (a server) there is no rule: `set`, `attach`, `detach` and `remove` do nothing.
- A reference written outside the engine (in a `style` attribute by hand, or in a style sheet of your own) is
  not seen by it: it reads the rule on `:root`, which follows `set` while no element is attached. A value that
  a styled component holds and that is also written by hand into a plain element's `style` shows that reader
  the number from when an element attached, until the last element detaches.
- A name is unique only as far as the binding makes it so (a hash of a `useId`).
- A value is not reactive in any framework: what rendered from `get()` does not render again.
