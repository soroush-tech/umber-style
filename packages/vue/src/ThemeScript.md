# ThemeScript.ts

## What it does

`ThemeScript` is a component that renders one `<script>` whose text is `themeScript(options)` of the core
and whose `nonce` is the prop of that name. Its other props are the options of `themeScript`.

## Why it exists

The theme a user chose is in `localStorage`, which a server cannot read, so the page has to apply it itself
before the first paint. The core makes the text; this file puts it in a Vue tree, with the same name and
props as `ThemeScript` of `@umber-style/react`.

## The logic

```mermaid
flowchart LR
  props["props: options and nonce"] --> split["nonce / options"]
  split --> text["themeScript(options): validated, escaped text"]
  text --> element["h script, nonce, text as innerHTML"]
  element --> server["server render: the text is in the HTML"]
  element --> client["client render only: the browser does not run it"]
```

## Decisions

- **The text is the core's**, so it is the same for every binding and a hash of it is stable. Invalid
  options throw during the render, with the message of `themeScript`.
- **The text is given as `innerHTML`**, which the server renderer writes as the content of the element and
  which the client sets as the content of a script it creates (that script is not run: only the server
  render's is). Hydration matches, but the attribute the script sets on `<html>` is not in the server's HTML.
- **No choices are a prop.** `themeScript` reads those of the render, and writes the text that also corrects
  what the server wrote where there may be one (`themeScript.md` of the core).
- **No other prop is read**, and the component reads no injected value.

## Limits

- It does not check where it is rendered: in the `<head>` before any content, not `async` or `defer`, is up
  to the caller.
