# sheets.ts

## What it does

The sheets a cache writes to. `createMemorySheet` keeps its rules in memory (a server render, a test).
`createDomSheet(key, container, options)` writes into the style elements `data-style="<key>"` of the
document of `container`, found or made when the first rule is written: with `speedy` by `insertRule` into
one element, without it as the text of an element of its own for each rule. `createOwnSheet` is the one of a
cache that is given none: with a page, the first that a plugin gives (`createSheet`, `../style/plugins.md`), else one in
the head of the page, or at the end of its body when a server sent style elements there, with the nonce of the
cache or of the page, and a warning when the policy refuses the element; without a page, one in memory. `createStyleSelector(prefix)` is the selector of
the elements that hold engine rules. `deleteCssRule` and `elementModes` serve the other parts.

## Why it exists

A cache writes to a `Sheet` (`insert`, `rules`, `remove`, `replace`, `document`) and does not know whether
that is memory or a document. The two DOM ways of writing have different costs and must never share an
element, so they live together with what they need (the nonce, the refusal of a policy, the elements a
server left).

## The logic

```mermaid
flowchart TD
  create["createDomSheet(key, container, speedy): its nonce option"] --> openSheet["openDomSheet(key, container, options, readNonce, onRefuse?)"]
  own["createOwnSheet of a cache with a page"] --> asked{"does a plugin give a sheet?"}
  asked -->|"yes, the first"| pluginSheet["that sheet, told prefix, nonce and onReject; nothing below is done for it"]
  asked -->|"no: readNonce: nonce of the cache, else findPageNonce(page), noting whether it is a script's; onRefuse with the checks"| openSheet
  openSheet --> renamed["warnRenamedOption: hasRuleText in development"]
  renamed --> nothing["nothing is added to the document; the element is claimed at the first rule"]
  nothing --> mode{"speedy?"}
  own -.-> last["readLast, at the first rule: the last element with engine rules in the body, if any; then only that element or a later one is taken, and a new one goes to the end of the body"]
  last -.-> mode
  mode -->|yes| ruleEl["first insert: element of key not written by text, else a new one in container, with readNonce() read once"]
  ruleEl --> insertRule["insert: insertRule into it; remove: deleteRule of the object kept; the element stays"]
  mode -->|no| firstEl["first insert: an empty element of key that no sheet uses, else a new one in container, with readNonce() read once"]
  firstEl --> anchor["anchor = first element"]
  anchor --> ins{"insert: anchor set?"}
  ins -->|yes| intoAnchor["text node into the anchor, anchor cleared"]
  ins -->|no| newEl["new element with data-style and nonce, its text, then after the element of the last rule"]
  intoAnchor --> list["elements[i] holds rules[i]"]
  newEl --> list
  list --> rem{"remove(i): other rules left?"}
  rem -->|yes| drop["element of rule i removed"]
  rem -->|no| keep["element emptied and kept as the anchor: the next rule goes where the rules were"]
  ruleEl --> watched{"onRefuse given? (the checks of a cache)"}
  firstEl --> watched
  watched -->|"yes, after the first rule"| refused{"the element the sheet made has no sheet?"}
  refused -->|yes| warnOnce["onRefuse(nonce): the cache warns once: no nonce found, the nonce of the cache refused, or the nonce of a script refused"]
  refused -->|no| quiet["nothing said, never looked at again"]
```

## The data

`elementModes` (`WeakMap<Node, 'text' | 'rules'>`, shared key `core.element-modes@1`) says how each style
element of the engine is written; `writtenText` (`WeakSet<Node>`, `core.written-text@1`) holds the text
nodes that sheets wrote.

## What it guarantees

- A sheet that writes nothing adds nothing to the document.
- A sheet written by text and one written by `insertRule` never share an element.
- A nonce is set before the element is in the document, which is when a policy checks it.
- With the development checks the sheet a cache makes for itself looks, once, at the element it made, right
  after its first rule: no sheet means a content security policy refused it (`watchRefusal`). The cache then
  warns once (key `refused`): with no nonce given and none found on the page, that no nonce was found; with a
  nonce given, that it is not the page's; with the nonce of a script of the page, that a page may give its
  scripts and its styles different nonces. An element made with the nonce of a style of the page is not
  warned about: the page allowed that nonce elsewhere.

- The rules that a cache writes in a browser come after those a server sent in the body, whatever the head
  holds: a props class of the browser wins over the base class of the server, which is in the same layer.

## Decisions

- With server elements in the body (React's `renderToString` puts them in front of the markup), the element
  of the cache goes to the end of the body, and an element of the key in front of them, such as the one of
  `extractPageStyles` in the head, is not written into (#306). Rejected: moving the elements of the server to
  the head. The cache is often made while React hydrates, and React may stand at one of those elements then: it
  would look for the next node of the app in the head. With none in the body the element is in the head, as before.
  When a content security policy refuses the new element (one that allows the styles of the page by hash), the
  element of the key in front of those of the server is written into, as before #306: `insertRule` into an element
  that the page let in is allowed, so every rule applies but one that a base class of the server beats.
- Two ways of writing to the DOM, text and `insertRule`, never share one element: changing the text of
  an element parses it again and drops inserted rules (the comment at `elementModes`). Text is the default
  outside production because it keeps `textContent` readable.
- Written by text, one element for each rule, not one text node for each rule of one element: a change of
  the text of an element parses all of it again. A later element is put right after the element of the
  sheet's last rule, so the rules of a sheet stay together and in the order of `rules`. Two sheets of one
  key never share an element (each element holds one rule of one sheet): a text sheet takes only an empty
  element that no sheet marked, and a second sheet of the key starts in the container.
- A DOM sheet finds or makes its element when its first rule is written, not when it is made, in both
  ways of writing: a cache or a sheet that writes nothing adds nothing to the document. Before, a style
  made at the top of a module with no nonce put an empty element with no nonce in the page at once, and a
  cache of the same key that had the nonce (a registry's, under a `CacheProvider`) found it and wrote into
  it, under a strict policy into an element the browser had refused. The element goes where it went (the
  end of `container`, at the time of the first rule now, so after what came into the container since the
  sheet was made). An empty element of the key that the page placed is still used and still not made by
  the engine; it goes to the first sheet of the key that writes, which may be one made after another
  sheet of the key. What reads the document needs no element of the sheet: `sheet.document` is the
  document of the container, the page is read and watched as before, and `findCache` reads the cache by its
  document. Written with `insertRule`, the element stays when the last rule is removed, as the anchor of a
  text sheet does, so that a sheet is in one element for its whole life.
- When the last rule of a text sheet is removed, its element stays, empty, as the anchor of the next rule,
  rather than a reference to its neighbours, which other code may move or remove. The anchor is marked
  `text`, so no other sheet takes it.
- `speedy` (true: `insertRule`) is the name of the option, the one boolean without `is` or `has`, because
  it is what apps already pass. It is not in the fingerprint: the two ways of writing give the same rules,
  so a server and a browser of different modes hydrate as before. `createCache` and `createDomSheet` call
  `warnRenamedOption` for `hasRuleText`, its name before 0.3.0, which is not read.
- `elementModes` and `writtenText` keep their shared keys (`@1`): a copy of the core of an earlier release
  reads them, and skips the text nodes of `writtenText` when it scans an element written by text. This
  copy never scans such an element, so it only adds to `writtenText`.
- The nonce of the page is read by the cache's own sheet, not by `createDomSheet`: a sheet an app makes
  carries what the app gives it, as before. It is read from elements the page already applied (a style
  element with a sheet, then a script), never from an element the policy refused, and only the engine's
  own rules go into the element that carries it, so it lets in nothing the policy did not allow already
  (`../theme/documentNonce.md`).
- The refusal is checked once, on the first element the sheet made, and only with the development checks:
  a production cache does no work for it. A nonce given to the cache that the page refuses is warned
  about and kept: the engine does not try another one.

## Limits

- Where the element goes is decided once, at the first rule. A style element that a server sends into the body
  after that comes after the rules of the browser.
- A sheet that a plugin gives is used as it is: the nonce of the page is not looked up for it, `speedy` is not told
  to it, and a refusal of a policy is not watched. Only its `onReject` is the cache's.
- A nonce is set only on a style element the sheet creates. Written with `insertRule`, the sheet uses the
  element of a server when there is one, which carries the server's nonce or none; the cache does not check.
  `options.nonce` is not read when a `sheet` is given, nor the nonce of the page.
- The nonce of the page is read once, at the first element: a page that gets its nonce later (no applied
  style or script yet) is not read again.
