# extractPageStyles() and createStyleTag()

The CSS of a server render or a static page, as text. When to use which is in [Server rendering](../../../docs/server-rendering.md).

## API

```text
import { extractPageStyles, extractPageStyleParts, createStyleTag } from '@umber-style/core'

extractPageStyles(cache: Cache, html: string, options?: PageStyleOptions & StyleTagOptions): PageStyles
extractPageStyleParts(cache: Cache, html: string, options?: PageStyleOptions): PageParts
createStyleTag(cache: Cache, options?: StyleTagOptions): string
```

`extractPageStyles` reads the `class` and `className` attributes of `html` and returns the CSS of those classes only, with the themes, `@keyframes` and global rules they need. It changes nothing in the cache. `extractPageStyleParts` is the same CSS in two parts. `createStyleTag` is a `<style>` element with everything the cache holds, whatever page wrote it.

| Option                                                                                                  | Default                      |
| ------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `themes`: theme classes to include although no element of `html` has them                               | none                         |
| `animations`: animation names to include although no class of `html` uses them                          | none                         |
| `context`: the context of the server render, so that the page gets the root themes that render declared | the root theme declared last |
| `nonce` (`StyleTagOptions`)                                                                             | that of the cache            |

`PageStyles` is `css`, `ids` (the theme classes and classes), `options` (the stamp for `data-options`) and `tag`. `PageParts` is `global` (what no class stands for) and `classes`, each a `PagePart` of `css` and `ids`.

`PageExtractOptions` is what `extractPage` of a [cache](createCache.docs.md) takes: `themes`, `animations`, `carried` (keys of style elements the document already has), `rendered` (ids the page names in markers) and `roots` (ids of root themes), each none by default.

## Examples

The tag of one page, the same CSS in parts, and the tag of the whole cache:

```ts
const used = engine.css({ color: engine.refs.palette.primary })
const themeClass = engine.themeClass(theme)
const html = `<p class="${themeClass} ${used}">Hello</p>`

const { tag } = extractPageStyles(engine.cache, html)
const { global, classes } = extractPageStyleParts(engine.cache, html)
const all = createStyleTag(engine.cache, { nonce: 'r4nd0m' })
```

## Limits

- The page is scanned as text: a class that a script adds later is not in the result.
