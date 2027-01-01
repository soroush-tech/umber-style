# choices.ts

The plugin, on the server and in the browser, that gives `themeCookie` the choices of the payload.

```mermaid
flowchart TD
  start["umber:choices, after the set-up file"] --> asked{"a plugin of configure asks for choices?"}
  asked -- no --> nothing["nothing: the payload holds none"]
  asked -- yes --> state["useState umber:theme-choices: read from the Cookie header on a server, from the payload in a browser"]
  state --> app["kept on the app"]
  app --> source["setChoiceSource: the choices of the app that asks"]
```

- **Kept on the app, asked through `tryUseNuxtApp`**: the source is one for the program, and requests at the
  same time each have their own app.
- **Nothing without the plugin**, so an app without theme cookies has the payload it had.
- **The browser never reads the cookie here**: it has to render what the server rendered, and the providers
  then follow the stored choice. A prerendered page was rendered with no request, so its choices are empty.
- **`theme.server.ts` runs after it** (`dependsOn`): `themeAttributes` and `themeScript` read the choices
  through the same source.
