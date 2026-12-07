# useCache.ts

Build: client (the server components build gives each style a plain function over its engine's cache, in `../style/createStyle.server.ts`).

## What it does

`createUseCache(readCache)` makes the hook `useCache()` of a style: the cache of the nearest `CacheProvider`
above the component, or, with none, the cache of the style's engine. It is the same choice that
`useStyleValue` makes for the cache of its rule, so code that reaches for the cache (a value made by another
package, such as the hooks of `@umber-style/motion/react`) writes where the styled components of the same
tree write.

## Why it exists

The cache of a subtree is context the binding owns (`../cache/CacheProvider.tsx`). A package that builds on
the engine cannot read that context itself without importing the binding's internals, so the binding
exports the one question it can answer.

## The logic

```mermaid
flowchart TD
  hook["useCache()"] --> pick{"a CacheProvider above?"}
  pick -->|yes| provided["its cache"]
  pick -->|no| own["readCache(): the engine's cache of the style"]
```

## What it guarantees

- The same cache `useStyleValue` of the same style uses in the same component (`useCache.test.tsx`).
- It reads the context with `use`, as the other hooks do, so a component that starts under a provider keeps
  its hooks in order.

## Decisions

- One hook of the style (`createStyle` returns it as it returns `useStyleValue`), not a free export:
  a configured style's `useCache` falls back to that style's engine. The default style forwards to its
  engine once it exists.
- It returns the `Cache` itself and nothing derived from it (no prefix helper): the cache already carries
  its `prefix`, `sheet` and `nonce`.

## Limits

- Under a provider that changes `value`, the next render reads the new cache; a value made from the old one
  keeps its rule there.
