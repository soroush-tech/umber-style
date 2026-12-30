# refusedCache.ts

## What it does

`createRefusedCache(fields, message)` makes the `Cache` that `createPluginCache` gives when the stamp of the
options that the server wrote on the page differs from the options of the cache. It has the plain fields of
the cache, an empty `registered` and `usedVariables`, and every member that is a function throws
`new Error(message)`, each time it is called.

## Why it exists

A module can make a cache that nothing ever uses: a component library that makes and exports one when it
loads, in an app whose engine has a cache of its own with the plugin of the server's build. That cache
differs from the stamp and writes nothing, so an error when it is made breaks a page that is right (#416).
The error is kept for the first use of the cache instead.

## The logic

```mermaid
flowchart TD
  make["createPluginCache"] --> differs{"a page, and its stamp differs (readStampDifference)?"}
  differs -->|no| whole["the cache of cache.ts"]
  differs -->|yes| refused["createRefusedCache"]
  refused --> use{"a member that is a function is called"}
  use --> error["throw Error(message)"]
  refused --> read["a plain field is read: prefix, fingerprint, registered, ..."]
  read --> value["its value"]
```

What reaches a member, so what throws:

- `css`, `cssIn`, `cssWith`, `cssHeld`, entries, global rules, `@keyframes`, `insertOnce`, themes and
  variables: the member itself.
- `createEngine`, `createLazyEngine` and the engine of `configure`: the engine calls `withStyleOptions` (or
  `setStyleMemo`) of a cache it is given, `withPlugins` with plugins, and `setKeyframesTheme` of every
  cache, the one it made too. So the engine throws at the call that makes it.
- A component under a `CacheProvider` of a binding: it asks for the engine over that cache.
- `extractPageStyles`, `extractPageStyleParts`, `createStyleTag`: `extractPage`, `extractPageParts`,
  `extract`.
- A live value (`declareLiveValue`, `../theme/liveValue.ts`) writes into a style element of its own with no
  other member of the cache, so it calls `getRules` first.

## What it guarantees

- Nothing is taken from the page: no element is read or watched, no development check is run, and no sheet
  is made.
- No plugin is asked for a sheet, told of the cache or given rules.
- It is not recorded (`cacheRegistry.ts`), so `findCache` gives the cache of the engine whichever of the two
  was made first.
- A cache that is accepted pays nothing: it is another object, and no member of an accepted cache has a
  check of its own.
- The record of the members is typed as `Cache`, so a member added to the interface does not compile until
  it is here.

## Limits

- The stamp is read once, when the cache is made.
- Where the only cache of a prefix in the browser is refused, `findCache` gives none: the release of the
  global rules of a server component does nothing, as with no cache at all.
