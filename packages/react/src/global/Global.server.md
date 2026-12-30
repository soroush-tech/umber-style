# Global.server.ts

Build: server (components build, no hook and no context). The client counterpart is `Global.ts`.

## What it does

`createGlobal(engine, readTheme, readNonce, sendStyles)` makes the `Global` for server components. It resolves
the global styles against the view of `readTheme()`, puts the rules of each set into the sub-layer `server` of
the global layer (`toServerSet`), writes every set into the cache for good, and returns the
style of the sets and of the animations they use (`sendStyles` of the texts of `collectGlobalTexts`),
followed by a `GlobalRelease` element when any set has rules.

## Why it exists

A server component cannot use a hook or an effect, and nothing unmounts on a server, so the rules are
written once during the render and sent as elements. The browser still needs to know about them, so that a
navigation away can release them: that is the job of the client component `GlobalRelease`, which this file
renders with the sets as plain JSON text. `../style/createStyle.server.ts` is the importer.

## The logic

```mermaid
flowchart TD
  styles["props.styles"] --> view["createThemeView(readTheme())"]
  view --> resolve["readGlobalSets: the sets of the same styles and view, else engine.resolveGlobal"]
  resolve --> layers{"has layers?"}
  layers -->|yes| sub["toServerSet: each rule in the sub-layer server of the global layer, the id ends in -server"]
  layers -->|no| each["insertGlobal(set, isRendered) for each set"]
  sub --> each
  each --> filter["keep sets with rules"]
  filter --> any{"any set with rules?"}
  any -->|no| noRelease["no release element"]
  any -->|yes| release["GlobalRelease: prefix, sets as JSON text"]
  filter --> els["sendStyles(collectGlobalTexts(cache, sets), the nonce of the request)"]
  els --> inline{"inline mode: a nonce in the request?"}
  inline -->|no| hoisted["style href precedence nonce elements, as in 0.6.0"]
  inline -->|yes| nonceStyles["one NonceStyles with the texts"]
  hoisted --> frag
  nonceStyles --> frag
  noRelease --> frag["Fragment: the style, then release"]
  release --> frag
```

## Who wins: a server or a client component

For the same selector and property the `Global` of a client component wins over that of a server
component (decided 2026-12-30, #369). Order of the style elements cannot hold it: a navigation or a
late piece of a stream adds the server's elements after the client's, and with no `StyleRegistry` React
keeps them in the order it met them. So the server's rules are in `@layer <prefix>-global{@layer
server{...}}`, and a rule of `<prefix>-global` itself wins over a sub-layer of it.

What follows from the layer:

- Specificity does not count between the two: any rule of a client `Global` that matches an element
  wins over a server `Global`, however specific the server's selector is.
- `!important` turns the order round: an `!important` of a server `Global` wins over an `!important`
  of a client one.
- `revert-layer` in a client `Global` goes back to the value of a server `Global`, which is now a layer
  under it; in a server `Global` it goes back past the global layer's sub-layer, to what the theme
  layer and the browser give.
- Two server `Global`s are in one sub-layer: specificity, then order, decides between them, as before.
- The same styles given to both give two rules and two `href`s, so the client's `Global` does not
  take over the server's element.
- Rules of `engine.insertGlobal` and of a client `Global` are not moved, and a `Global` of a render
  with no server components is the client build's: nothing changes there.
- With `hasLayers: false` there is no layer: the order of the elements decides.

Rejected: an order of the elements (a server component cannot choose it), and a layer of its own
beside `<prefix>-global` (the layer order statement of the cache, which every sheet and every app's own
statement carry, would change).

## The data

The props of `GlobalRelease`: `prefix` (the cache prefix) and `sets`, the `JSON.stringify` of `[id, rules][]`.

## What it guarantees

- No hook, no context. `../serverGuard.test.ts` checks that the files of the server build call none.
- `GlobalRelease` is imported from a `'use client'` file, so in a bundler of server components the import is
  a reference to it; it is never run on the server (`../vitest.clientReferences.ts` mocks it the same way).
- The `href` of a set of a server component is the set's id with `-server`.
- Each `href` is sent once, however many components render the same set: React sends a hoisted element
  once, and in inline mode (a request with a nonce, from a source or the cache) `NonceStyles` shows a text in place once
  in the request (`../server/inlineStyles.server.ts`).
- The style carries the nonce of the request (`readNonce`): the cache's, or the answer of the source
  registered with `setNonceSource`; it returns a Promise of its elements while that has not come.

## Decisions

- The sets are sent as text, not as an object, so the same sets in a new payload are equal (comment in
  `GlobalRelease.ts`).
- The view of the theme comes from `readTheme`: base theme, else the first provider of the request, else empty.
- The sets are those of `readGlobalSets` (`../server/styleElements.ts`): a render with the styles and the view of a
  render before gets the sets resolved then, so a function of the theme is not called again (nor the `css`
  template it returns read again).

## Limits

- Nothing is released on the server: the rules stay in the cache for the life of the process.
