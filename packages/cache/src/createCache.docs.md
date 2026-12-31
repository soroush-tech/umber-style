# createCache()

A cache keyed by a name, with the members that a server rendering set-up reads and wraps. How to set it up is in [The cache and server packages](../../../docs/cache-and-server.md).

## API

```text
import createCache from '@umber-style/cache'
import { createCache } from '@umber-style/cache' // the same function

createCache(options: UmberCacheOptions): UmberCache
```

The options are those of the core's `createCache` (see [Options reference](../../../docs/options.md)), with `key` for `prefix` and without `onInsert`, which the package uses itself. `speedy` is the option of the core, with the meaning that an app moving from the styling library it used already gives it: `speedy: true` writes the rules with `insertRule`, `speedy: false` writes each rule as the text of a style element of its own, readable through `textContent` (see [`speedy`](../../../docs/options.md#speedy)). Without it, the rules are text outside production and go in with `insertRule` in production. `nonce` is the nonce of a content security policy: the cache's own style element in the browser carries it, it is `cache.nonce`, and the tags of [`createInstance`](../../server/src/createInstance.docs.md) carry it (see [Content security policy](../../../docs/server-rendering.md#content-security-policy)). A key is lowercase letters, digits and hyphens, starting with a letter; another throws:

```text
Error: Invalid cache prefix "Bad Key": use lowercase letters, digits and hyphens.
```

| Option                                                                                                       | Default                                                                          |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `key`                                                                                                        | none: it is required                                                             |
| `suffix`                                                                                                     | `''`                                                                             |
| `hasLabels`, `hasLayers`, `hasPruning`, `hasColorFallbacks`, `hasVendorPrefixes`, `hasScope`, `hasBaseClass` | `true`                                                                           |
| `hasValueRepair`, `hasStyleMemo`                                                                             | `false`                                                                          |
| `hasDevChecks`                                                                                               | on in development                                                                |
| `speedy`                                                                                                     | `true` in production and where there is no `process`, else `false`               |
| `sheet`                                                                                                      | the style element of the key where there is a `document`, else a sheet in memory |
| `nonce`                                                                                                      | none                                                                             |

`tokenSignature`, which the engine gives, is also accepted and is `''` by default. It throws a `TypeError` for `onInsert`, and an `Error` for a key, or a suffix, that is not of the allowed characters.

### The cache it returns

`createCache` returns the cache of `@umber-style/core` (`css`, `extract()`, `getRules` and the rest), with `key` as its prefix and these members added:

<!-- readme:cache-api start -->

| Member                                             | What it is                                                                                                                                                                        |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`                                              | The key it was made with. It is the prefix: the first part of every class name and variable, and the first word of `data-umber`                                                   |
| `compat`                                           | `false` by default. Set it to `true` and `inserted` holds the CSS text of each group of rules instead of `true`                                                                   |
| `inserted`                                         | Each group of rules written since the cache was made, by name: its CSS text with `compat`, else `true`. The names of the `data-umber` elements on the page at start-up are `true` |
| `insert(selector, serialized, sheet, shouldCache)` | Called by the cache after it writes a group of rules: `selector` is `''`, `serialized` is `{ name, styles }`, `shouldCache` is `true`. It records the group in `inserted`         |
| `registered`                                       | The style object of each class the cache made, a `Map`: `registered.get(className)`. Read by class name, `registered[className]` is `true`                                        |
| `sheet.tags`                                       | The style elements that hold the rules of the cache, in document order: its own and those on the page with its key. `[]` without a document                                       |

<!-- readme:cache-api end -->

Among the members of the core's cache is `setStyleMemo(boolean)`, which turns [the memo](../../../docs/style-memo.md) of an existing cache on or off: a library that makes its cache when its module loads calls it with the choice of its app, `cache.setStyleMemo(true)`. The classes and rules are the same either way (see [`hasStyleMemo`](../../../docs/options.md#hasstylememo)).

### In the browser

A cache made where there is a `document` reads the page at once (the document of its sheet: see [Another document](../../../docs/cache-and-server.md#another-document)): the style elements of its key, `data-umber="<key> ..."` and `data-umber="<key>-global ..."`, as well as the engine's own (`data-style`, `data-precedence`). It learns their rules as it learns those of any server page, and writes none of them again: classes, global rules, `@keyframes` rules, theme variables. The names in each `data-umber` go into `inserted` as `true`. An element that arrives later as a child of `<head>` or `<body>` (a registry streams them into the body after the cache started) is read when it arrives, and its rules are not written again (`packages/core/src/cache/cache.document.test.ts`); its names are not added to `inserted`, which holds the elements of start-up.

Types: `UmberCache`, `UmberCacheOptions`, `CacheOptions` of the core, `SerializedRule` (`{ name, styles }`) and `UmberSheet`. `UmberCache`, `SerializedRule` and `UmberSheet` are declared in `@umber-style/core`, with the other types apps import, and exported again here, by `@umber-style/react`, `@umber-style/vue` and `@umber-style/css`: one type, whichever package a file imports it from.

## Examples

Replace `insert` with a function that calls the one it replaces, and it sees each new group of rules once. From the tests of the package (`index.test.ts`, `renderPage` and `wrapInsert`):

```ts
import createCache from '@umber-style/cache'
import { createEngine } from '@umber-style/core'

const theme = { palette: { primary: '#0000ff', accent: '#ff0000' }, space: [0, 4, 8] }

const cache = createCache({ key: 'app' })
cache.compat = true
const prevInsert = cache.insert
const written: string[] = []
cache.insert = (...args) => {
  const serialized = args[1]
  written.push(serialized.name) // serialized.styles is the CSS
  return prevInsert(...args)
}

const engine = createEngine(theme, { cache })
const themeClass = engine.themeClass(theme, 'light')
const fade = engine.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const box = engine.css({ color: engine.refs.palette.primary, animation: `${fade} 1s` })
engine.insertGlobal({ body: { margin: engine.refs.space[1] } })
```

`cache.inserted` is then, in the order the groups were written:

```json
{
  "app-layers": "@layer app-theme,app-global,app-components,app-overrides;",
  "app-theme-1u39y9v": "@layer app-theme{.app-theme-1u39y9v{color-scheme:light;}}",
  "@keyframes:keyframes-1acbpvw": "@keyframes keyframes-1acbpvw{0%{opacity:0;}100%{opacity:1;}}",
  "app-5jg77": "@layer app-components{.app-5jg77{color:var(--app-palette-primary);animation:keyframes-1acbpvw 1s;}}",
  "app-theme-1u39y9v-beaiho": "@layer app-theme{.app-theme-1u39y9v{--app-palette-primary:#0000ff;}}",
  "app-global-1pbfzrw": "@layer app-global{body{margin:var(--app-space-1);}}",
  "app-theme-1u39y9v-4f4vee": "@layer app-theme{.app-theme-1u39y9v{--app-space-1:4px;}}"
}
```

| Name                          | The group                                                                                                         |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `<key>-layers`                | The layer order statement, once                                                                                   |
| A class                       | The rules of that class                                                                                           |
| A theme class                 | Its rule the first time; each time variables are added to it (pruning), what is added, under `<class>-<hash>`     |
| `<key>-root-<hash>-<hash>`    | The rule of the root theme on `:root`: its id and a hash of its text, so each time it is written anew, a new name |
| `<key>-global-<hash>`         | A set of global rules                                                                                             |
| `@keyframes:<name>`           | A `@keyframes` rule                                                                                               |
| `@property:<variable>:<hash>` | A `@property` rule                                                                                                |

Each group is reported once: a second `css` of the same style writes nothing and calls nothing. A rule that the page already has is not written, so it is not reported either. A call with `shouldCache` `false` records nothing. Two caches keep their rules apart.

A page that a server rendered, read in the browser:

On the page that a registry wrote, `createCache({ key: 'soroush' })` in the browser gives:

```ts
const elements = cache.sheet.tags.map((tag) => tag.getAttribute('data-umber'))
// ['soroush soroush-layers soroush-global-1xngop0 @keyframes:keyframes-1acbpvw soroush-hero-root-76d9i0 soroush-root-49xedb-1ql2sy9', null]
const { inserted } = cache
// { 'soroush-layers': true, 'soroush-global-1xngop0': true, '@keyframes:keyframes-1acbpvw': true, 'soroush-hero-root-76d9i0': true, 'soroush-root-49xedb-1ql2sy9': true }
```

The second element is the cache's own (`data-style="soroush"`). Rendering the same page over that cache gives the same markup and calls `insert` for nothing (`registry.test.tsx`); the same holds for a page written with `constructStyleTagsFromChunks`, whose two elements come first in `sheet.tags` (`hydration.test.ts`), and for a cache over that page in `index.test.ts`, whose own style element stays empty.

## Limits

<!-- readme:cache-limits start -->

- A style element is read when the cache is made, and later when it is added as a child of the `<head>` or the `<body>` of the cache's document (the cache watches the children of both, and the root element until there is a body). One added deeper, inside another element, is not read. The body was checked in jsdom, and in Chromium with the stream of the App Router fixture.
- `registered[className]` is `true`, not the style text. The style object is `registered.get(className)`.
- There is no `container` option of the cache: give it `createDomSheet(key, container, { nonce })` as its sheet. The `nonce` of the cache is not read when a `sheet` is given.
- With pruning (the default), the rule of a theme class or of the root theme grows as rules use more of its variables. Each addition is reported to `insert` again, under a new name (for example `app-theme-1u39y9v-beaiho`). Code that collects names must take each one as a new group, as the registry does.

<!-- readme:cache-limits end -->
