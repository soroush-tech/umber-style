# useIsServerHtml.ts

## What it does

`useIsServerHtml()` says whether the markup of the component that calls it is, or was, in the HTML a server
sent: true in a server render and in the hydration of that HTML, false in a component that the browser rendered
first (a client-only root, a mount after hydration). The answer stays for as long as the component is mounted.

## Why it exists

The inline script of a provider with a `switchKey` runs while the browser parses the page, and nowhere else.
React warns about a `<script>` that it creates in the browser, and such a script never runs. The hydration of
a server's HTML has to render it all the same, or the markup does not match.

## The logic

```mermaid
flowchart TD
  render["render"] --> where{"a server render or a hydration?"}
  where -->|yes| server["React asks the server snapshot: note true in a ref, return it"]
  where -->|no| client["React asks the snapshot: the ref, false for a component mounted here"]
  server --> later["a later render in the browser"]
  later --> kept["the snapshot reads the ref: still true"]
```

## Decisions

- **The snapshot reads what the server snapshot noted.** After a hydration React compares the two; they agree,
  so the component renders once. Rejected: a snapshot that is `false` in the browser, kept with `useState`
  (as `NonceStyles` does, which needs that second render): every hydrated provider would render twice.
- **A ref, not a flag of the module**: a provider may hydrate late (a stream, a lazy boundary) while others
  have been in the browser for a long time.

## Limits

- After a hydration that failed, React renders the tree again in the browser: those components answer false,
  which is right for them.
