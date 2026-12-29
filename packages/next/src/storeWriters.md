# storeWriters.ts

Build: client. Imported by `StyleRegistry.tsx`. It does not import `next`.

## What it does

The half of the registry that only `StyleRegistry` needs: what writes the store of a request into HTML, and
what makes a cache write into the store. The store itself, its context and `registerTexts` are the binding's
(`packages/react/src/server/styleRegistry.ts`), whose components fill it, and come through
`@umber-style/react/internal`.

- `takeRegistered(store)` takes what was registered since the last call, as the elements of one flush;
  `renderRegistered(store)` renders them, `null` when nothing is new.
- `watchCache(cache, store)` makes every new group of rules of a cache of `@umber-style/cache` a text of
  the store: the rules of the client components under the `CacheProvider` of a `StyleRegistry`.

## The logic

```mermaid
flowchart TD
  flush["useServerInsertedHTML callback, every flush"] --> take["takeRegistered: splice pending"]
  take --> group["group by prefix and nonce, a text with none takes store.nonce"]
  group --> empty{"no group?"}
  empty -->|yes| nothingNew["null"]
  empty -->|no| els["style nonce data-umber prefix hrefs data-umber-registry, one per group"]
  insert["cache.insert, wrapped once"] --> written{"written before?"}
  written -->|no| reg["registerTexts into the last registry's store"]
  written -->|yes| pass["the wrapped insert only"]
  reg --> pass
```

## The data

- A flush element: `<style nonce data-umber="<prefix> <href>..." data-umber-registry="">`, its text the
  texts joined, a string child, which React escapes as it escapes the text of every style element
  (`</style` cannot end it).
- `watchedCaches`: a `WeakMap` from a cache to the store of the last registry that took it.

## What it guarantees

- `data-umber="<prefix> ..."` is the form the engine's cache in the browser reads as rules of the page
  (`createStyleSelector`), and `@umber-style/cache` as names it has: the browser writes none of them again.
  `data-umber-registry` tells the elements of this registry from those of a registry an app writes:
  `NonceStyles` and `keepRootRule` count only these.
- A cache's `insert` is wrapped once, however many registries take it, and calls the function it wraps.
- Nothing calls React when the module loads.

## Decisions

- A text that came with no nonce is written with the nonce of the request, when one of its texts came with
  one: a client component of a style with no nonce of its own, next to server components whose nonce comes
  from a source. A nonce the policy does not name refuses nothing more than no nonce does.
- One element for each prefix and nonce, rather than one for each text: one element for the whole first
  piece, as React's own merged element is.

## Limits

- With no `useServerInsertedHTML` (a set-up that is not the App Router) nothing takes the store, and nothing
  is written.
