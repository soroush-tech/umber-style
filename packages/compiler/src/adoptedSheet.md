# adoptedSheet.ts

A `Sheet` of the engine over a constructed style sheet in `document.adoptedStyleSheets`. The adopted sheets of a document stand after all its `<link>` and `<style>` elements, whenever those arrive. That is the reason for the file: the props class of a component is in the same cascade layer as its base, and has to win over the base of a CSS file that loads later.

## The model

There are two style sheets, made and adopted together, in this order:

1. **The copy** of what a server sent (`copy`, called by `takeServerRules` of the plugin in `runtime.ts`). In its style elements the props class of a server would lose to the base of a file that arrives later; from here it wins.
2. **The sheet of the run time** (`insert`, `remove`). It is the second because a base that is streamed late goes into the copy, and must not win over a props class that the run time has written by then.

A rule whose classes are all compiled is not copied, and `dropCompiled` takes it out when a lazy chunk registers its classes: the CSS file is there by then. So the page ends with the order it has without a server: the files, then everything else. `compiled` is the set of `runtime.ts`, which grows.

`rules` holds the text of the rules, in order, as every sheet of the engine does. A second list, `objects`, has the `CSSRule` object of each, at the same index; `copies` pairs each copied rule with its object. A rule is removed by finding its object in the sheet, not by its index: an extension or a tool of the page may have put a rule of its own in the sheet, and an index would then remove another rule.

```mermaid
flowchart TD
  copy["copy(rules of a server)"] --> known{"every class of the rule compiled?"}
  known -->|yes| file["left out: a CSS file holds it"]
  known -->|no| made
  insert["insert(rule)"] --> made{"the sheets are made?"}
  made -->|no| make["two new CSSStyleSheets of the page's window, the copy first, added after the adopted sheets there"]
  made -->|yes| try
  make --> try{"the browser takes the rule?"}
  try -->|yes| keep["text and CSSRule kept"]
  try -->|no| reject["skipped; for insert, onReject(rule, reason)"]
  remove["remove(index)"] --> find["the CSSRule is found in its sheet and deleted"]
  drop["dropCompiled()"] --> compiled{"every class compiled by now?"}
  compiled -->|yes| find
```

## Decided

- The sheets are made at the first rule, written or copied, so a page whose styles are all in files adopts nothing.
- The constructor is that of the document's own window: a sheet made in one document cannot be adopted by another, which matters for a cache of an iframe.
- `speedy` is not read. A constructed sheet has no text form in the page, so there is nothing to choose.
- A rule that names a compiled class and another one stays in the copy. The other may be a selector (`.card:hover .note`) or the class the rule is for. In doubt it is kept: a second copy of a base in front of the run time changes nothing, a props class that is missing does.
- The style elements of the server are not touched. React owns them, and the cache finds the rules of a held class in them. A held class of a styled component is in the `overrides` layer, which is never copied; one that is held in the `components` layer by hand leaves its copy behind.
- A nested cascade layer for the bases would need no copy, but a `:hover` rule of a base would then lose to a plain declaration of a props class, which it wins over today.
- There is no nonce: a content security policy does not cover rules set through the CSSOM.
