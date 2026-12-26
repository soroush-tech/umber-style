# scanStyleText.ts

## What it does

`scanStyleText(prefix, text, found?)` reads the CSS text of an engine's style element, which is compact
and has no comments, in one pass, and adds what it holds to a `StyleFindings`: the layer order statement,
the classes that rules name, each theme class with the variables it declares, the `@property` rules,
the `@keyframes` names, the variables the rules use, the number of top-level rules, the top-level rules
that may be global, the places of the rules of a root theme, and the top-level rules that name a class of
the prefix with their text. `createEmptyFindings()` makes the empty record.

## Why it exists

A cache that starts in a browser, or hydrates a server-rendered page, finds style elements already there.
It must know what they hold so that it does not write a rule twice and so that its bookkeeping (which
classes exist, which variables are used, which themes declared what) matches the page. This file turns the
text into that picture. `cache.ts` calls it on the text of each style element it adopts. It is its own
file because it reads text only; it uses `readName` from `../text/cssName.ts` for the names of classes and `scanVariables` from `../text/variables.ts` for the references in a body.

## The logic

```mermaid
flowchart TD
  start["scanStyleText(prefix, text, found)"] --> loop["next character"]
  loop --> ch{"which character?"}
  ch -->|"quote"| str["skip the string"]
  ch -->|"{"| open["open a block: its prelude is the text since the boundary"]
  ch -->|"}"| close["close the innermost block"]
  ch -->|"semicolon at top level"| stmt["record a statement"]
  close --> kf{"a @keyframes block?"}
  kf -->|yes| addKf["add the name to keyframes"]
  kf -->|no| leaf{"block with no block inside?"}
  leaf -->|yes| record["record the rule"]
  record --> what{"what is the prelude?"}
  what -->|"@property"| prop["properties by variable name"]
  what -->|"other at-rule or :where(:root)"| skip["nothing to record"]
  what -->|"a single theme class"| theme["themes: class -> declared variables"]
  what -->|"classes with the prefix"| cls["classes, minus markers; variables used"]
  close --> top{"back at the top level?"}
  top -->|yes| place["ruleCount++; root rule -> roots; may be global -> globals; names .prefix- -> classRules"]
  stmt --> layer["@layer statement sets hasLayerOrder; any statement counts as a rule"]
```

A rule is recorded only when it holds no block of its own, so a rule inside `@media` or a layer is read at
its innermost level. Strings are skipped so that braces or semicolons inside them are not taken for syntax.

## The data

`StyleFindings`: `hasLayerOrder`, `classes: Set`, `themes: Map<class, Set<variable>>`,
`properties: Map<variable, rule text>`, `keyframes: Set`, `variables: Set`, `ruleCount`,
`globals: [index, text][]`, `roots: number[]` and `classRules: [index, text][]` (indexes among the
top-level rules). `listComponentRules(prefix, found)` picks from them those of the `components` layer, each with the names of the prefix in its text, for the plugins that take the rules of a server (`adoptPage.md`): the text does not say which name is the class the rule was made for, so all are given. `classRules` holds every top-level rule that is not a root rule and whose text has
`.<prefix>-`: a layer block of a class, a class in no layer, an at-rule that holds one. The cache compares
those texts with the rules it wrote, to delete a copy of one that arrives later (`cache.md`, #91); a global
rule that names a class is among them too, and the comparison leaves it. A theme class is a
prelude that is exactly one class starting with `<prefix>-theme-`; its variables are the custom properties
the body declares. The markers `<prefix>-boundary`, `<prefix>-scheme-light` and `<prefix>-scheme-dark`, and
theme classes, are not put in `classes`.

## What it guarantees

- One pass over the text, in order, with no pattern that backtracks (the test `reads a large text in one
  pass`).
- It adds to the findings it is given, so several style elements can be read into one record.
- It survives text that ends inside a block or a string (`adds to the findings it is given, and survives
  text that ends inside a block or a string`).
- A root theme, `:where(:root){...}` in the `<prefix>-theme` layer or in none, is listed in `roots` and is
  never a global rule. The selector is `ROOT_SELECTOR` of `../theme/theme.ts`, the one the cache writes the rule with.
- A layer statement, `@property`, `@keyframes` and a rule of a class `.<prefix>-...` are not global rules.

## Decisions

- Top-level rules are counted so that the cache can compare with the browser's own rule count, which is
  the number "when the browser kept them all" (the doc comment of `ruleCount`).
- A rule with more in its selector than one theme class is not a theme rule (`does not take a rule with
  more in its selector for a theme rule`).
- The text is assumed to be what an engine wrote: compact, no comments. The reason for not handling
  comments is not recorded in the code, but the doc comment states the assumption.

## Limits

- CSS comments are not skipped; text with comments is outside what it reads.
- A class name is read by `readName` of `../text/cssName.ts`, so it is read whole when it has upper-case or non-ASCII
  letters, and an escape in it is decoded: the recorded name is the one the cache keys the class by.

## Theme sets

`isRootRule` knows the first block of a set after the layer: `:where(:root)` (alone or first in a list), `:root[data-...]`,
`:host([data-...])`, or the media rule of the system's choice, so a set sent by a server is a root rule that the
browser's cache removes when it declares its own. The rules of a nested set (`.class:not([data-...])`,
`.class[data-...]`, in `@scope` or `@media`) are read as the rules of that theme class: they declare variables
and use none. A rule that names its class twice (`.class[data-...],.class:not([data-...])`) is one class's.
