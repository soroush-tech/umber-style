# keepRootRule.ts

## What it does

`keepRootRule(prefix, rootId, rule, page)` leaves one root rule of `prefix` in the style elements that React
keeps for it (`data-precedence`), after the browser part of a provider of the server components build has
committed: the one in the element of `rootId` (written again there when an earlier pass deleted it), and none in
any other element.

## Why it exists

React keeps a style element for the life of the document. After the root theme changed (a refresh that renders
another theme, a navigation back) the elements of the earlier themes are still there, and each holds a root
rule: the order of the rules decides what the page shows. It was part of `ProviderScope.tsx`; it moved here so
that file stays under the size of a source file.

## The logic

```mermaid
flowchart TD
  start["page, prefix, rootId, rule"] --> find["the style elements of the prefix, and of a registry for it"]
  find --> own{"the element of rootId is in the document?"}
  own -->|no| stop["nothing changes"]
  own -->|yes| each["for each element, its rules from the last"]
  each --> sheet{"has a sheet?"}
  sheet -->|no| skip["skip it: a policy refused it"]
  sheet -->|yes| match{"rule of a root theme or a set?"}
  match -->|yes, and the element is not the own one or one was kept| drop["delete it"]
  match -->|yes, the first kept| keep["keep it"]
  each --> none{"own element kept none?"}
  none -->|yes| write["insert the rule"]
```

## What it guarantees

- Only the elements of React's precedence and of a `StyleRegistry` for the prefix are touched, never the
  browser's cache or a registry an app writes itself.
- A root rule is recognised by the start of its text: `:where(:root)`, the root or a host with an attribute (a
  set), or a media rule of the system's choice (on a root with no attribute or marked `system`), with or without
  the theme layer.

## Limits

- The match is on `cssText`, and nothing happens until the element of `rootId` is in the document.
