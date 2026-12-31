# leftOut.server.ts

The server plugin of `compile`: calls `leaveOut` once, when the server loads it, so that the static styles of
the CSS files that every page links stay out of the HTML. The data is the module that `leftOut.ts` of this
package makes.

```mermaid
flowchart LR
  virtual["virtual:umber-nuxt/left-out: styles, files"] --> leave["leaveOut, at load"]
  leave --> pages["each page rendered after it leaves those bases out"]
```

It is a file of its own, added only with `compile`, as `@umber-style/vite-vue` is installed only then.
