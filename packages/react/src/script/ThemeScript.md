# ThemeScript.tsx

Build: both. No hook, no context, no `'use client'`: a server component can render it, and the server build
(`index.server.ts` of this folder, which the server entry imports) exports the same one.

## What it does

`ThemeScript` renders one `<script>` whose text is `themeScript(options)` of the core and whose `nonce` is the
prop of that name. Everything else it is given is an option of `themeScript`.

## Why it exists

The theme a user chose is in `localStorage`, which a server cannot read, so the page has to apply it itself
before the first paint. The core makes the text; this file is the one place that puts it in a React tree
(`dangerouslySetInnerHTML`, as React offers for a script's text, never an inline style).

## The logic

```mermaid
flowchart LR
  props["props: options and nonce"] --> split["nonce / options"]
  split --> text["themeScript(options): validated, escaped text"]
  text --> element["script element, nonce, text as innerHTML"]
  element --> server["server render: the text is in the HTML"]
  element --> client["client render only: React does not run it"]
```

## Decisions

- **The text is the core's**, so it is the same for every binding and a hash of it is stable. Invalid
  options throw during the render, with the message of `themeScript`.
- **No choices are a prop.** `themeScript` reads those of the render, and writes the text that also corrects
  what the server wrote where there may be one (`themeScript.md` of the core).
- **A server render runs it; a client render does not.** The browser runs a script of the HTML it parses,
  and does not run one that a script inserts. A tree that only mounts on the client has to put the text in
  `index.html` itself (`themeScript` gives it). On hydration the markup matches, but the attribute the script
  sets on `<html>` is not in the server's HTML: put `suppressHydrationWarning` on `<html>`.
- **No nonce prop falls back to none.** The prop is the request's nonce; the component reads no context.

## Limits

- It does not check where it is rendered: in the `<head>` before any content, not `async` or `defer`, is up
  to the caller.
