# findMissingStyles.ts

## What it does

`findMissingStyles(root?, options?)` inspects a live page and returns a list of `StyleProblem`s: a class of
the engine on an element that no rule names (`class-without-rule`), a variable that a matching rule uses
and the element has no value for (`variable-without-value`), and a global rule for `html`, `body` or
`:root` whose variables nothing above declares (`root-without-theme`). An empty list means nothing is
missing.

## Why it exists

A styled page can look wrong with no error: a class that was never inserted, or a theme that is not
applied above the element that uses its variables. The browser says nothing. This check reads the rules of
the engine's own style elements from the document and compares them with the elements and their computed
style. It is run by the dev checker of a cache (`devChecks.ts`), by the end-to-end tests
(`e2e/helpers/rules.ts` and the dev tests), and exported by `index.ts` for anyone who wants it.

The end-to-end tests run this file in the page, the checker that the development mode runs: they bundle
it with what it imports (`readName` of `../text/cssName.ts`) into one script and send that script into the page
(`e2e/helpers/rules.ts`). So it imports like any module of the core, and the name reader it uses is the
one the engine uses.

## The logic

```mermaid
flowchart TD
  start["findMissingStyles(root, options)"] --> doc{"a document exists?"}
  doc -->|no| empty["return []"]
  doc -->|yes| prefix{"prefix from options or the first style element?"}
  prefix -->|none| empty
  prefix -->|found| rules["collectRules: style rules of the engine's style elements, groups included"]
  rules --> named["classes the rules name; markers: boundary, scheme-light, scheme-dark, theme-0"]
  named --> elements["options.elements if given (the first run of the page check is the whole page, the next ones the changed elements), else root itself and every element under it"]
  elements --> cls{"element has an engine class that is not a marker?"}
  cls -->|no| isRoot{"element is html or body?"}
  isRoot -->|yes| rootCheck["findRootProblems"]
  isRoot -->|no| nextEl["next element"]
  cls -->|yes| classCheck["findClassProblems: class not in the named set, and no rule of the page names it now"]
  classCheck --> varCheck["findVariableProblems: matching rule, not a state, variable has no computed value"]
  varCheck --> yield["yield the problems of this element, then the next one"]
  rootCheck --> yield
```

### One element at a time, and only some elements

`scanMissingStyles` is the whole check as a generator: it reads the rules once, in steps that yield an empty
list (`collectRules`: one step for each style sheet listed, one for each 200 rules read for their variables
and class names), then yields the problems of each element in turn. `findMissingStyles` drains it. The page check of `devChecks.ts` pulls from it
a few elements at a time, in idle time, so a large page is never held for long. `options.elements`
replaces "root and everything under it" with a list; each element in it gets the full check (classes,
variables, and the root rules for `<html>` and `<body>`), and nothing under it is added: the caller says
what to look at. The page check passes the elements that changed since its last run, so the cost of a run
follows what changed, not the size of the page (#224). The rules are still read in full for each run, but in
steps, so a slice that the deadline ends stops between two of them (#250: reading every rule in the first
slice held a large page for 605 ms). The list of elements is one `querySelectorAll`, which is cheap; the
reading of the rules is what costs, and the reads of computed style that force a layout.

The rules read at the start can be older than an element: the page changes between two slices, as a
client-side navigation that commits new elements with their rules does, and the list of elements is taken
after the rules were read (or, for a changed element, its class is read at its turn). So a class that the
reading does not name is looked for again, in the selectors of the style elements as they are then
(`isNamedNow`), before it is reported. It is looked for once for each name in a run, and nothing more is read
when every class is named. The variables need no such step: a rule written later is not asked about, and the
values are computed at the element's turn.

The rules are read from `style[data-style]`, `style[data-precedence]` (the ones React hoists) and
`style[data-umber]` elements of the prefix and of its `-global` set. For each rule the file keeps the
variables it uses without a fallback (`var(--prefix-x)`) and whether its selector is a state (`:hover`,
`:focus`, `:active`, `:focus-visible`, `:focus-within`). Rules for states are never checked.

### How a name is read

`readName` of `../text/cssName.ts` reads each name; this is what it does with the text of a rule.

The classes that a rule names, and the variables that it uses, are read from the text of the rule
(`selectorText`, `cssText`), from the dot (or `var(`) to the first unit that a name of CSS cannot hold. A
class of the engine is `<prefix>-<label>-<hash><suffix>`, and the label carries the names of components as
they were given (`View`, `Sidebar-Item`), so upper-case letters are common; a label can hold any letter past
ASCII too. The engine writes the name as it is, never escaped, but a browser escapes a character in the
text of a rule that a name cannot hold as it is (`.a\:b`), and a rule written by hand can have escapes too.
So the reader takes every unit that a name can hold, and reads each escape to the character it stands for,
the form that `classList` holds.

```mermaid
flowchart TD
  at["the unit at end"] --> slash{"a backslash?"}
  slash -->|yes| hex{"hex digits after it?"}
  hex -->|"1 to 6"| code["their code point, and one white space after them; 0, half of a pair or past U+10FFFF is U+FFFD"]
  hex -->|none| next["the next unit as it is; past the end, nothing"]
  code --> add["add the character"]
  next --> add
  slash -->|no| name{"a letter of either case, a digit, -, _, or past ASCII?"}
  name -->|yes| add
  name -->|no| stop["the name ends"]
  add --> at
```

Each unit is tested with comparisons of its code, never with a regular expression.

## The data

```
{ kind: 'class-without-rule', name, element: 'div[card]', message, key: 'class:<name>' }
{ kind: 'variable-without-value', ..., key: 'variable:<name>:<selector>' }
{ kind: 'root-without-theme', ..., key: 'root:<selector>' }
```

`key` is what makes two problems the same one, so a warner can show each once.

## What it guarantees

- With no document or no engine style element, it returns `[]` (`findMissingStyles.node.test.ts`).
- A rule of another document (an iframe) is still read: a style rule is told by the name of its class, not
  by `instanceof`.
- A selector the browser cannot parse matches nothing and does not throw.
- A variable with a value from an ancestor is not a problem; only the computed value counts.
- An element that has left the page by the time its slice is scanned is skipped, when its scope is still in the
  page: a detached element has an empty computed style, so every variable it uses would look missing (an app
  that replaces its page between the collection and the scan, as a client-side navigation does). A scope that
  is itself detached (an element a test built) is checked as before.
- A class with upper-case letters, letters past ASCII, or escapes in the text of its rule is read whole,
  so it is found when a rule names it and reported when none does (`findMissingStyles.test.ts`, and
  `page.browser.test.ts` for the escapes that Chromium keeps in `selectorText`; jsdom reads them itself).
- It reads, and never writes, the page.
- With `options.elements`, an element gets every check that the whole-page form gives it; only the choice
  of elements differs. An element of the list that is not in the page is checked as it is.

## Decisions

- Marker classes (`-boundary`, `-scheme-light`, `-scheme-dark`) and `-theme-0`, the theme class of a theme
  that declares nothing, have no rule by design and are left out.
- A root problem is one for each rule, with all its missing variables, because the cause is one rule.
- `options.prefix` wins over the prefix read from the page.
- The message of a class that no rule names ends with the fix of its most likely cause in an app of
  server components: `...which no rule names: if it is the class of a sheet entry passed as text
  (String(entry), entry.className), use the entry itself where the style is used, importing its sheet
  there: a class name carries no rule` (#88). A class name passed as text, from a server component to a client component
  among others, carries no rule; a style passed from a server component to a client component does not
  carry its CSS either, which `flattenStyle` warns about in development (`../sheet/sheetEntry.md`).

## Limits

- The generator reads the rules when the first element is asked for, so a rule written during the slices
  of a run is not seen by that run, except to find the rule of a class that the reading does not name; the
  next one reads it.
- Looking for a class again reads every selector of the engine in one step, not in slices: once for each
  name that no rule of the first reading names.
- It reads the stylesheet through `element.sheet`; a style element with no sheet is ignored.
- It cannot see a rule that the page never inserted for an element it does not hold in the DOM yet.
- A name is found by looking for `.<prefix>-` in the text of a selector: a prefix that the browser writes
  with an escape is not found, and a dot inside a string of an attribute selector is read as a class.
- A rule that uses one variable twice gives the problem twice; they have the same `key`, so a warner shows
  it once.
