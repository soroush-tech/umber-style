# createInstance()

The CSS that one rendered page needs, from the class names in its HTML. How to set it up is in [The cache and server packages](../../../docs/cache-and-server.md#a-static-or-server-page-createinstance).

## API

```text
import createInstance from '@umber-style/server/create-instance'
import { createInstance } from '@umber-style/server/create-instance' // the same function

createInstance(cache: Cache): ServerInstance
```

`cache` is a cache of `@umber-style/cache`, or any cache of the engine. It returns the four functions below, and throws nothing of its own.

<!-- readme:server-api start -->

| Function                                  | Returns                                                                                                                                                                                                                                               |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `extractCriticalToChunks(html, options?)` | `{ html, styles }`: the chunk `<key>-global` (the layer order, the `@property` and `@keyframes` rules, the theme classes and the global rules; its ids are the theme classes and the global ids), then `<key>` (the rules of the classes of the page) |
| `constructStyleTagsFromChunks(chunks)`    | One `<style data-umber="<chunk key> <ids>">` for each chunk that has CSS, in order, as text, with ` nonce="..."` (escaped) when the cache has a nonce. A page with no class of the engine gets the global element only                                |
| `extractCritical(html, options?)`         | `{ html, css, ids }`: the chunks joined, in the same order                                                                                                                                                                                            |
| `renderStylesToString(html, options?)`    | `html` with the elements of its chunks right after its `<head>` when it has one, else at its start. `options` is `{ themes }`, the theme classes no element of the HTML has                                                                           |

<!-- readme:server-api end -->

The options of the three functions that read HTML, none with a default:

- `themes`: theme classes that no element of the HTML has.
- `context`: the context object of the server render of the page (Vue's `renderToString(app, context)`), so that the page holds the root themes that render declared.

The CSS is decided as `extractPageStyles` decides it (`createInstance` is a thin layer over `extractPageStyleParts` of `@umber-style/core`): the global rules of the page (each set that `engine.insertGlobal` wrote for the app, as in the examples, and each set of a `Global` that the HTML carries or names in its marker), the `@keyframes` rules the page uses, the theme classes with the variables in use. A set of a `Global` that another page rendered is not in the chunks of this one, whichever page was rendered first (`pageGlobal.test.tsx`). See "What the scan reads" in [Server rendering](../../../docs/server-rendering.md). The cache is not changed, so one cache can serve pages rendered at once, and the same page gets the same CSS.

Types: `ServerInstance`, `CriticalOptions`, `CriticalStyles`, `CriticalChunks`, `StyleChunk`, and `Cache` of the core, exported again.

## Examples

The chunks of a page and its style elements:

```ts
import createCache from '@umber-style/cache'
import { createEngine } from '@umber-style/core'
import createInstance from '@umber-style/server/create-instance'

const theme = { palette: { primary: '#0000ff', accent: '#ff0000' }, space: [0, 4, 8] }

const cache = createCache({ key: 'app' })
const engine = createEngine(theme, { cache })
const themeClass = engine.themeClass(theme, 'light')
const fade = engine.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const box = engine.css({ color: engine.refs.palette.primary, animation: `${fade} 1s` })
const unused = engine.css({ color: engine.refs.palette.accent })
engine.insertGlobal({ body: { margin: 0 } })
const html = `<div class="${themeClass}"><p class="${box}">x</p></div>`

const { extractCriticalToChunks, constructStyleTagsFromChunks } = createInstance(cache)
const chunks = extractCriticalToChunks(html)
const styleTags = constructStyleTagsFromChunks(chunks)
```

`chunks.styles` is two chunks, in this order:

```json
[
  {
    "key": "app-global",
    "css": "@layer app-theme,app-global,app-components,app-overrides;@keyframes keyframes-1acbpvw{0%{opacity:0;}100%{opacity:1;}}@layer app-theme{.app-theme-1u39y9v{--app-palette-primary:#0000ff;color-scheme:light;}}@layer app-global{body{margin:0;}}",
    "ids": ["app-theme-1u39y9v", "app-global-83groy"]
  },
  {
    "key": "app",
    "css": "@layer app-components{.app-5jg77{color:var(--app-palette-primary);animation:keyframes-1acbpvw 1s;}}",
    "ids": ["app-5jg77"]
  }
]
```

and `styleTags` is one element for each chunk that has CSS:

```text
<style data-umber="app-global app-theme-1u39y9v app-global-83groy">@layer app-theme,app-global,app-components,app-overrides;@keyframes keyframes-1acbpvw{0%{opacity:0;}100%{opacity:1;}}@layer app-theme{.app-theme-1u39y9v{--app-palette-primary:#0000ff;color-scheme:light;}}@layer app-global{body{margin:0;}}</style><style data-umber="app app-5jg77">@layer app-components{.app-5jg77{color:var(--app-palette-primary);animation:keyframes-1acbpvw 1s;}}</style>
```

The class `unused` and the variable `--app-palette-accent` are in neither: no element of the page has that class.

A theme that no element has:

```ts
const dark = engine.themeClass(theme, 'dark')
const { extractCriticalToChunks, extractCritical, renderStylesToString } = createInstance(cache)
const [global] = extractCriticalToChunks(html, { themes: [dark] }).styles
// global.ids: [themeId, darkId, 'app-global-...']; global.css has .<darkId>{--app-palette-primary:#0000ff;color-scheme:dark;}
extractCritical(html, { themes: [dark] })
renderStylesToString(html, { themes: [dark] })
```

Put into the HTML:

```ts
const page = `<!DOCTYPE html><html><head lang="en"><title>t</title></head><body>${html}</body></html>`
renderStylesToString(page)
// <!DOCTYPE html><html><head lang="en"><style data-umber="app-global ...">...</style><style data-umber="app app-5jg77">...</style><title>t</title></head>...
```

A cache made for one request can hold the nonce of that request, and every tag of its instance carries it, escaped. From `packages/server/src/createInstance.test.ts`:

```ts
const cache = createCache({ key: 'app', nonce: 'req"1' })
const engine = createEngine(theme, { cache })
const box = engine.css({ color: engine.refs.palette.primary })
engine.insertGlobal({ body: { margin: 0 } })
const { extractCriticalToChunks, constructStyleTagsFromChunks } = createInstance(cache)
constructStyleTagsFromChunks(extractCriticalToChunks(`<p class="${box}">x</p>`))
// <style data-umber="app-global ..." nonce="req&quot;1">...</style><style data-umber="app app-..." nonce="req&quot;1">...</style>
```

## Limits

<!-- readme:server-limits start -->

- The global rules of a `Global` reach the chunks of a page through the marker in its HTML. HTML that leaves out the markup of a `Global` (a part extracted apart from the rest) leaves its rules out too. A registry does not read markers: it sends each rule once in the request that writes it.

<!-- readme:server-limits end -->
