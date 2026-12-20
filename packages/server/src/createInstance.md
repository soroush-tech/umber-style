# createInstance.ts

## What it does

`createInstance(cache)` returns the server functions of one cache: `extractCriticalToChunks(html)` gives
the CSS a page needs in two chunks, `extractCritical(html)` gives it in one piece,
`constructStyleTagsFromChunks(chunks)` writes `<style data-umber>` elements (with the nonce of the cache,
when it has one), and
`renderStylesToString(html)` puts those elements into the HTML. The subpath
`@umber-style/server/create-instance` exports it as the default and by name.

## Why it exists

A server render must send the CSS of the page it rendered, and a browser must be able to tell which rules
those elements already hold. The decision of what a page needs is in the core (`extractPageStyleParts`).
This file is the thin layer that names the chunks after the cache key and writes them as tags. The tests
of `server` (`appSetUp`, `hydration`, `pageGlobal`, `registry`, `sharedCache`) and the fixture app use it.
It knows no framework.

## The logic

```mermaid
flowchart TD
  html["html string"] --> parts["extractPageStyleParts(cache, html, options)"]
  options["options.themes: theme classes no element has"] --> parts
  parts --> global["global: layer order, @property, keyframes, theme and global rules"]
  parts --> classes["classes: the rules of the classes found in the html"]
  global --> chunks["styles: { key-global } then { key }"]
  classes --> chunks
  chunks --> one["extractCritical: join css, flatten ids"]
  chunks --> tags["constructStyleTagsFromChunks"]
  tags --> filter{"css is ''?"}
  filter -->|yes| drop["no element for that chunk"]
  filter -->|no| nonce{"the cache has a nonce?"}
  nonce -->|yes| withNonce["style data-umber='key ids...' nonce='escaped nonce' css"]
  nonce -->|no| tag["style data-umber='key ids...' css"]
  withNonce --> render
  tag --> render["renderStylesToString"]
  render --> head{"html has a head tag?"}
  head -->|yes| afterHead["tags right after the head"]
  head -->|no| atStart["tags at the start"]
```

The `data-umber` value is the chunk key followed by its ids, separated by spaces. The cache package reads
the same attribute on the client (the first word is the key, the rest are names it will not write again).

## The options

`extractCritical`, `extractCriticalToChunks` and `renderStylesToString` take a second argument,
`CriticalOptions`: `{ themes?: readonly string[]; context?: object }`, forwarded as it is to `extractPageStyleParts`. `themes`
takes what `extractPageStyles` takes: whole `themeClass(...)` results or their first class (each value is
split on white space). A theme class that no element of the HTML has (the one on `<html>`, a theme offered
for switching) is then written into the global chunk, trimmed to the variables the page uses, and its id is in
the ids of that chunk. Without the option, or with an empty list, the output is what it was before. The type is
declared here, with `themes` and `context` only, rather than reusing the core's `PageStyleOptions`, which also has
`animations`: the server functions offer what was asked for and no more. `context` is the object a Vue server
render ran with (`renderToString(app, context)`): the page holds the root theme that render recorded in it, by id
(`renderContext.md` of the core); without it the root declared last is in every page. A React page under a `CacheProvider` needs neither: the outermost provider's marker in its markup names its root (`pageRoot.test.tsx`).

## The data

- `StyleChunk`: `{ key, ids, css }`. `key` is `<cacheKey>-global` or `<cacheKey>`.
- Example from the test: `<style data-umber="app-global ...">@layer app-theme,app-global,app-components,app-overrides;@layer app-global{body{margin:0;}}</style>`.
- `CriticalStyles`: `{ html, css, ids }`; `CriticalChunks`: `{ html, styles }`.

## What it guarantees

- The cache is not changed, so one cache can serve pages rendered at once; the same page gets the same
  CSS (test "gives the same output for the same page, and keeps two caches apart").
- With no `themes`, or an empty list, the chunks are the same as before the option existed (test "adds the
  theme classes it is given ...").
- The global chunk comes first, then the classes chunk.
- A chunk with no CSS gets no element.
- `html` is returned as given, in `extractCritical` and `extractCriticalToChunks`.
- No browser global is used.
- The named export `createInstance` is the default export, with the same type (the test "is the named
  export too, with the same type").

## Decisions

- The `Cache` that `createInstance` takes is exported as a type (#108): a library that depends on the server package alone and hands the function on names it through this entry.
- The key of each chunk comes from `cache.prefix`.
- The nonce comes from the cache (`createCache({ key, nonce })` of `@umber-style/cache`), where a server
  that makes a cache for each request has the nonce of that request. It is escaped once, when the instance
  is made, by `createNonceAttribute` of the core, which `createStyleTag` and `extractPageStyles` use too,
  so every tag of a server is written the same way.
- The function is the default export and also a named one, the same function. A library that is an ES
  module package and ships a CommonJS build has its bundler compile `import createInstance from '@umber-style/server/create-instance'` as Node's
  interop does, where the default is the whole `module.exports` (`{ __esModule: true, default, createInstance }`),
  not the function, so it throws `is not a function`; `import { createInstance } from '@umber-style/server/create-instance'` gets the function.
  The shape of the CommonJS file (`cjsDefault: false` in `tsdown.config.ts`) was left as it is: making the
  function `module.exports` would change what every existing `require` of the entry gets.
  `scripts/smoke-packed.mjs` runs that interop on the packed tarball.
- The head is found with `/<head(?:\s[^>]*)?>/i`, so `<header>` is not a head; with no head, such as a
  fragment, the tags go at the start.

## Limits

- Only the first `<head ...>` is used, and the pattern does not understand a `>` inside an attribute
  value of the head tag. No test covers that.
- It extracts from the class names present in the HTML string; a class made after the HTML was built is
  not seen.
- The nonce is read once, when the instance is made: a cache whose `nonce` changed later (it is a read-only
  member, so only by a cast) keeps the first one here.
