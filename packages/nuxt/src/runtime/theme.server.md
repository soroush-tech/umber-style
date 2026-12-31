# theme.server.ts

The server plugin of `themeScript`: the script of the theme and the attribute of `<html>`, with the choices of
the request. Its options are those of the app, in the template `#build/umber-options.mjs`.

```mermaid
flowchart LR
  options["themeScript of the config"] --> settings
  choices["useThemeChoices"] --> settings["settings"]
  settings --> attributes["htmlAttrs: themeAttributes"]
  settings --> script["script: themeScript, nonce, first in the head"]
```

- **Server only.** A head entry in the browser would write the attribute again, over the stored choice that
  the script put there.
- **Not for a server island** (`env: { islands: false }`): the head of an island is added to the page in the
  browser, with its `htmlAttrs` and scripts.
