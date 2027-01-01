# theme.server.ts

The server plugin of `themeScript`: the script of the theme and the attribute of `<html>`, with the choices of
the request. It runs after `umber:choices`, whose source `themeAttributes` and
`themeScript` read. Its options are those of the app, in the template `#build/umber-options.mjs`.

```mermaid
flowchart LR
  choices["umber:choices: setChoiceSource"] --> attributes
  options["themeScript of the config"] --> attributes["htmlAttrs: themeAttributes"]
  options --> script["script: themeScript, nonce, first in the head"]
```

- **Server only.** A head entry in the browser would write the attribute again, over the stored choice that
  the script put there.
- **Not for a server island** (`env: { islands: false }`): the head of an island is added to the page in the
  browser, with its `htmlAttrs` and scripts.
