# adoptedSheet.ts

A `Sheet` of the engine over a constructed style sheet in `document.adoptedStyleSheets`. The adopted sheets of a document stand after all its `<link>` and `<style>` elements, whenever those arrive. That is the reason for the file: the props class of a component is in the same cascade layer as its base, and has to win over the base of a CSS file that loads later.

## The model

`rules` holds the text of the rules, in order, as every sheet of the engine does. A second list, `held`, has the `CSSRule` object of each, at the same index. A rule is removed by finding its object in the sheet, not by its index: an extension or a tool of the page may have put a rule of its own in the sheet, and an index would then remove another rule.

```mermaid
flowchart TD
  insert["insert(rule)"] --> made{"the sheet is made?"}
  made -->|no| make["new CSSStyleSheet of the page's window, added after the adopted sheets there"]
  made -->|yes| try
  make --> try{"the browser takes the rule?"}
  try -->|yes| keep["text and CSSRule kept"]
  try -->|no| reject["onReject(rule, reason); the rule is skipped"]
  remove["remove(index)"] --> find["the CSSRule is found in the sheet and deleted"]
```

## Decided

- The sheet is made at the first rule, so a page whose styles are all in files adopts nothing.
- The constructor is that of the document's own window: a sheet made in one document cannot be adopted by another, which matters for a cache of an iframe.
- `speedy` is not read. A constructed sheet has no text form in the page, so there is nothing to choose.
- There is no nonce: a content security policy does not cover rules set through the CSSOM.
