# page.server.ts

The server plugin that puts the styles of a page in its head.

```mermaid
flowchart TD
  rendered["app:rendered"] --> markup{"markup?"}
  markup -- no --> nothing["nothing"]
  markup -- yes --> extract["extractPageStyles of the markup and the teleports"]
  extract --> head["ssrContext.head: style data-style, data-options, nonce, priority low"]
```

- What a `Teleport` rendered is in `ssrContext.teleports`, not in the markup of the app.
- `context: ssrContext` is the context that the render ran with, which holds the root theme of the page.
- The priority `low` puts the element after the CSS files of the build, which Nuxt adds to the head after this
  hook: a base of a file must not win over a class made from props. The head of Nuxt escapes `</style` in the
  CSS.
- A server island renders through the same hook, so it has its styles in its own head.
