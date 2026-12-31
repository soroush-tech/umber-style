# composables.ts

`useThemeChoices`: the theme choices of the request, carried from the server to the browser.

```mermaid
flowchart LR
  cookie["Cookie header"] --> read["readThemeChoices, on the server"]
  read --> state["useState umber:theme-choices"]
  state --> payload["payload"]
  payload --> browser["the same choices in the browser"]
```

The providers get the same choices from the module (`choices.md`). The browser never reads the cookie here: it has to render what the server rendered, and the providers then
follow the stored choice. A prerendered page was rendered with no request, so its choices are empty.
