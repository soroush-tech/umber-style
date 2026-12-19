# liveClass.ts

## What it does

Finds the live values that a class reads, and puts an element in the writes of those values or tells the
values that something the engine cannot see reads them. `readLiveNames(cache, className)` gives the names of
their variables; `attachLiveNames(names, element)` attaches the element to each declared value and returns
what detaches it; `rootLiveNames(names)`, `rootLiveStyle(style)` and `rootLiveRules(rules)` record that a value is
read where the engine cannot see the element.

## Why it exists

A live value is written on the elements that read it, through the CSSOM, and not in a rule on `:root`
(`liveValue.md`). A binding's styled component must know which values its element reads, and the cache
must know which values are read by what it writes for other code. Both are answered here, from the same source:
the merged style that the cache registered for a class.

## The logic

```mermaid
flowchart TD
  render["a styled component's render has its className"] --> any{"a value was ever made, a document, a class?"}
  any -->|no| none["no names: one comparison"]
  any -->|yes| each["each class of className: cache.registered.get(class)"]
  each --> memo{"names of this style object remembered?"}
  memo -->|no| walk["walk it: text (the reference var(--x-value-id), whole in calc text too), live values, nested styles and lists"]
  memo -->|yes| names
  walk --> names["names, without repeats"]
  names --> tag{"the element is a tag?"}
  tag -->|yes| attach["on mount: attachLiveNames: each declared handle attaches the element; an undeclared name is rooted"]
  tag -->|no| comp["a component is given the same ref (binding): a DOM element with a class of the component gets attachLiveNames"]
  comp -->|"any other value, or no ref after mount"| root["rootLiveNames"]
  cache["the cache registers a style (css, held class, entry in use)"] --> read{"inside a styled component's read?"}
  read -->|yes| nothing["nothing: its element attaches"]
  read -->|no| rootstyle["rootLiveStyle: every name of the style is rooted"]
  global["a global style, keyframes"] --> rootrules["rootLiveRules: the names in the text of the rules, always"]
```

## Decisions

- **Names, by the style, not by the rule text.** A class that is written already is not compiled again, and
  a style that went through `add(value, 4)` holds the reference as text and no longer the value, so the
  names are read from the style registered for the class: the text for a reference, the value for a
  value. The names of a style object are kept by that object (a `WeakMap`), so a class is walked once.
- **Roots are recorded where a style is registered, not where a reference is written as text.** The text
  of a reference is written in a styled component's own render as well (a template string in the `style` prop, `add(left, 2)`),
  and that is a reader that attaches. What cannot attach is a style the cache registers outside a styled
  component, which `engineStyler.ts` marks by running its reads inside `readAsAttached`.
- **A selector that reaches outside the element roots its values too.** The variable of an element reaches
  the element, its pseudo-elements and what is inside it, never a sibling or an ancestor. A nested key is
  joined as `joinSelector` of `../style/selectors.ts` says (`&` is the element, a key without `&` is a
  descendant), so a key reaches outside when it has a `+` or `~` outside brackets and parentheses
  (`& + &`, `& ~ span`), or directly inside the parentheses of `:is(...)`, `:where(...)` or `:has(...)`
  (`:is(& + div)`, `:is(:where(& + p))`; the innermost parentheses decide), or a `&` inside `:has(...)`
  (`:has(&)`). A `+` in an `:nth-*(...)` formula, a `+` or `~` in `[...]`, and one only inside
  `:not(...)` (which filters the element itself: `&:not(.a + &)`) do not count.
  A value found under such a key is returned (attached) and also rooted, by `readLiveNames`; at-rules,
  descendants, children and pseudo selectors (`& span`, `& > *`, `&:hover`, `&::before`, `.parent &`) stay
  attached only. The memo of a style holds both lists.
- **An undeclared name is rooted**, not skipped: if an element reads a value whose rule is declared
  after it (an element rendered before its value's component mounts), the rule is kept in step from the
  start.
- The pattern of a name is `var(--...-value-...`, the form the bindings and motion name a value by.

## Limits

- `reachesOutside` reads the key as text, and is conservative: it may root a value that a key does not
  reach (`:is(.a + b, &)` is one that does not), and never skips one that it does.
- A reference written outside the engine (a `style` attribute written by hand, a style sheet of its own)
  is not recorded: it keeps what the rule on `:root` held, the first number.
- Nothing is found on a server: it declares no rule and writes no element.
