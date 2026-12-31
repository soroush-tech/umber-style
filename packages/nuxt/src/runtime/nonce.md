# nonce.ts

The plugin that gives the nonce of the page to style elements of the engine that have none. The head of a
server island comes from a request of its own, which does not carry the nonce of the page.

```mermaid
flowchart TD
  side{"server or browser?"} -- server --> event["event.context.nonce of the request"]
  side -- browser --> element["the nonce of the style element that the server sent"]
  event --> has{"a nonce?"}
  element --> has
  has -- no --> nothing["nothing"]
  has -- yes --> hook["tags:resolve: style elements with data-style of the prefix, and no nonce, get it"]
```

A nonce that a tag already has stays.
