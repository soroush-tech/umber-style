# useCache.ts

## What it does

`createUseCache(readCache)` makes `useCache()` of a Vue style, called in `setup` (or in a functional
component): the cache of the nearest `CacheProvider` above the component, or, with none, the cache of the
style's engine. It is the same choice `useStyleValue` makes for the cache of its rule, so code that reaches
for the cache (the composables of `@umber-style/motion/vue`) writes where the styled components of the same
tree write. `createStyle.ts` gives each style one, and `defaultStyle.ts` forwards to it.

## Why it exists

The cache of a subtree is injected by `CacheProvider.ts`, whose key the binding owns. A package built on
the engine cannot inject it without importing that key, so the binding exports the one question it can
answer. The React binding has the same name, `useCache`.

## The logic

```mermaid
flowchart TD
  setup["useCache() in setup"] --> pick{"a CacheProvider above?"}
  pick -->|yes| provided["inject: its cache"]
  pick -->|no| own["readCache(): the engine's cache of the style"]
```

## What it guarantees

- The same cache `useStyleValue` of the same style uses in the same component (`useCache.test.ts`).
- An app with no `CacheProvider` pays nothing: `injectCache` does not look for one until a provider has
  been set up.

## Decisions

- A function of the style, as `useStyleValue` is, so a configured style's `useCache` falls back to that
  style's engine. It returns the `Cache` itself.

## Limits

- `CacheProvider` reads its `value` once, in `setup`: `useCache` gives that cache for the life of the
  provider.
