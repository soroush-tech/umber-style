# styleRegistry.ts

Build: client. Imported by `NonceStyles.tsx`, by the client build (`../styled/styled.ts`,
`../theme/ThemeProvider.tsx`, `../global/Global.ts`, `../style/createStyle.ts`) and, through `../internal.ts`,
by `StyleRegistry` of `@umber-style/next`. Nothing in the binding imports `next`.

## What it does

It holds the store of the style registry of one request, the context that carries it, and how the components
of the binding fill it. The component that provides the context, and what writes the store into the stream,
are in `@umber-style/next` (`packages/next/src/StyleRegistry.md`, `packages/next/src/storeWriters.md`).

- `createRegistryStore()` makes the store of a request (`StyleRegistry` makes one with `useState`, so the
  server render of each request has its own, and the page in the browser has one that stays empty).
- `getRegistryContext()` is the context, made on first use; `markRegistryRendered()` records that a registry
  has rendered.
- `useStyleRegistry()` gives the store of the nearest `StyleRegistry`, or undefined; it reads the context
  only once `markRegistryRendered()` has been called in the program.
- `registerTexts(store, prefix, texts, nonce)` adds the texts the request has not registered yet. Only
  where there is no document: a server render.

## Why it exists

Next.js 16.4.6 gives React the nonce as the script nonce only, so the `<style data-precedence>` element
React merges the hoisted elements into has none, and the server components build sends its styles in
place instead (`NonceStyles`), where with JavaScript off they shift `:first-child`, `:nth-child` and `+`,
and a class first shown in a `Suspense` fallback had no rule for one frame when the content replaced it.
Next.js calls the callbacks of `useServerInsertedHTML` on every flush and writes their HTML before the
piece React has rendered: in the head for the first piece, at the top of the body before each later one.
The store is what those callbacks write: every text the request rendered since the last flush, so a rule
always comes before the first element that uses it, and is never among the elements of the page.

## The logic

```mermaid
flowchart TD
  sources["NonceStyles, client styled, ThemeProvider, Global, watched cache insert"] --> reg["registerTexts(store, prefix, texts, nonce)"]
  reg --> doc{"a document?"}
  doc -->|yes| skip["nothing: the browser writes nothing"]
  doc -->|no| first["store.nonce: the first nonce of the request"]
  first --> each{"prefix and href seen in the request?"}
  each -->|yes| known["skipped"]
  each -->|no| pend["pending, in order, for StyleRegistry to take"]
```

## The data

- `StyleRegistryStore`: `seen` (`<prefix> <href>` of each text registered in the request), `pending` (the
  texts not written yet, each with its prefix, `href`, text and nonce), `nonce` (the first nonce a text of
  the request came with).
- The shared state `react.style-registry@1`: the context, made on first use, and `isRendered`.

## What it guarantees

- Each text is written once in a request, in the order the request registered it, and before the piece of
  the stream that holds the element that registered it.
- In the browser nothing is registered and the store stays empty; an app with no registry reads no context.
- The text comes from the engine (its caches, or the props of `NonceStyles`), never from the page.
- Nothing calls React when the module loads.

## Decisions

- `seen` is by prefix and `href`: two engines may name a text alike (an animation name has no prefix).

## Limits

- The order of a request is the order its server render calls the components. A text registered by a
  render that React throws away is still written.
