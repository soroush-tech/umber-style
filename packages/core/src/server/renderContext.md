# renderContext.ts

## What it does

Lets a binding tell `extractPageStyles` which root themes one server render declared, through the context
object that the framework gives that render. `recordRenderedRoot(context, id)` adds the id of a root theme to
the context; `readRenderedRoots(context)` reads them back. The context is an object the framework made for
the one render (Vue's `renderToString(app, context)`), so what it holds belongs to that page and to no other.

## Why it exists

An engine has one root theme, the one declared last. A prerender that renders many pages on one engine, one
after the other, would put the root rules of the page rendered last into every page. React puts the style
element of its root in the page's markup, which names it. Vue renders no element for it, so nothing in the
markup says which root the page declared; the render context does.

```mermaid
flowchart TD
  provider["outermost provider, in a server render"] --> record["recordRenderedRoot(context, id)"]
  record --> set["a Set of ids under a symbol of the context"]
  extract["extractPageStyles(cache, html, { context })"] --> read["readRenderedRoots(context)"]
  set --> read
  read --> ask["cache.extractPage(..., { roots })"]
```

## The data

The ids are a `Set` under `Symbol.for('umber-style.rendered-roots')`: a registered symbol, so that two copies
of the package read the same key, and it cannot clash with a key of the app or the framework. The text of a
root stays in the cache by id (`CacheState.roots`) for good, so a page extracted after another page replaced the
engine's current root still finds its own.

## Decisions

- A symbol key, not a prefixed string: the context is a plain object that apps also write to, and a symbol
  is not enumerated by a serialiser of the context.
- Core knows no framework: the key and the two functions take any object.

## Limits

- Without a context nothing is read, and `extractPageStyles` keeps its old way (the root declared last).
