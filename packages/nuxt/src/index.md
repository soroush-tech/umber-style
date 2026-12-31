# index.ts

The Nuxt module of the package: it runs while an app is built (and in `nuxt dev`), and changes the options of
that build. What runs in the app is in `runtime/`.

## The model

The options are `umber` of the config: `setup`, `themeScript` and `compile`. The module has no state. It
checks `setup`, gives it the alias `#umber/setup` that `runtime/setup` imports, adds the plugins and the
composable by the paths of the files beside it, and for `compile` adds two Vite plugins.

```mermaid
flowchart TD
  options["umber in nuxt.config"] --> file{"setup names a file?"}
  file -- no --> error["Error: the build stops"]
  file -- yes --> alias["alias #umber/setup"]
  alias --> streaming["experimental.ssrStreaming off, now and in modules:done"]
  streaming --> plugins["plugins: setup, page.server, nonce, choices; composable useThemeChoices"]
  plugins --> theme{"themeScript?"}
  theme -- yes --> script["template umber-options.mjs, plugin theme.server"]
  theme -- no --> compile
  script --> compile{"compile?"}
  compile -- yes --> load{"vite-vue loads?"}
  load -- no --> missing["Error: add vite-vue and vite"]
  load -- yes --> vite["umber() and leftOut, plugin leftOut.server, inlineStyles off"]
  compile -- no --> done["done"]
```

## Decisions

- **Streaming is turned off by the option, not by a route rule or a hook of the server.** Nuxt puts
  `experimental.ssrStreaming.enabled` into the server as a constant: off, no request streams, whatever a
  route rule says. It is set in the set-up of the module, which runs before the head module of Nuxt reads it,
  and again in `modules:done` for a module that comes later and turns it on.
- **A message only when something changes:** an app that had streaming off, or inline styles off already,
  gets none.
- **`@umber-style/vite-vue` is imported only with `compile`,** so it is an optional peer.
- **`packages` of `umber()` holds `nuxt` and this package.** The compiler follows the imports from the
  entries of the build to the module that uses `compiled()`, and of the installed packages only those named:
  the entries of a Nuxt build are in `nuxt`, and the set-up file is imported by `runtime/setup`, in this one.
- **The paths have forward slashes** (`createResolver`): Nuxt writes them into the code of the app, where a
  Windows path would not parse.
- **The named export `umberModule`** is the default export: a package with a default export also has it by
  name (`packages/packages.md`).
