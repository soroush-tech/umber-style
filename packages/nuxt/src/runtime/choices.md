# choices.ts

The plugin, on the server and in the browser, that gives `themeCookie` the choices of the payload.

```mermaid
flowchart TD
  start["umber:choices, after the set-up file"] --> asked{"a plugin of configure asks for choices?"}
  asked -- no --> nothing["nothing: the payload holds none"]
  asked -- yes --> state["useThemeChoices: read from the request, or from the payload"]
  state --> app["kept on the app"]
  app --> source["setChoiceSource: the choices of the app that asks"]
```

- **Kept on the app, asked through `tryUseNuxtApp`**: the source is one for the program, and requests at the
  same time each have their own app.
- **Nothing without the plugin**, so an app without theme cookies has the payload it had.
