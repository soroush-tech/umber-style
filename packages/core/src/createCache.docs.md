# createCache()

The cache makes class names, writes their rules once and gives the CSS back. An engine makes one itself; make your own to choose where the rules go, or to share them.

## API

```text
import { createCache, RULE_LAYERS } from '@umber-style/core'

createCache(options?: CacheOptions): Cache
RULE_LAYERS // ['theme', 'global', 'components', 'overrides']
```

It throws an `Error` for a `prefix` that is not a lowercase letter followed by lowercase letters, digits and hyphens, and a `TypeError` for a `suffix` with another character than letters, digits, hyphens, underscores and characters outside ASCII. A cache whose options differ from those of the server that rendered the page throws at its first use.

### Options

Each option is explained in [Options reference](../../../docs/options.md#cache-options).

| Option                                                                                                       | Default                                                                               |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `prefix`                                                                                                     | `'css'`                                                                               |
| `suffix`                                                                                                     | `''`                                                                                  |
| `hasLabels`, `hasLayers`, `hasPruning`, `hasColorFallbacks`, `hasVendorPrefixes`, `hasScope`, `hasBaseClass` | `true`                                                                                |
| `hasValueRepair`, `hasStyleMemo`                                                                             | `false`                                                                               |
| `hasDevChecks`                                                                                               | on in development                                                                     |
| `speedy`                                                                                                     | `true` in production and where there is no `process`, else `false`                    |
| `sheet`                                                                                                      | a [DOM sheet](createDomSheet.docs.md) where there is a `document`, else one in memory |
| `nonce`                                                                                                      | none; not read when a `sheet` is given                                                |
| `tokenSignature`                                                                                             | `''`; the engine gives it                                                             |
| `onInsert(name, css)`                                                                                        | none; called after each group of rules is written                                     |

### Cache

A `ClassValue` is a style object, a sheet entry, a class name, a falsy value that is left out, or a list of them. A `ClassLayer` is `'components'` or `'overrides'`, and a `RuleLayer` is one of `RULE_LAYERS`.

| Member                                                                                                                                          | What it does                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `css(...values)`                                                                                                                                | One class for all the values, merged left to right, in `components`. Foreign class names pass through in front; `''` with nothing                                           |
| `cssIn(layer, ...values)`                                                                                                                       | The same in a `ClassLayer`                                                                                                                                                  |
| `cssWith(options, ...values)`                                                                                                                   | The same with `ClassOptions`: `layer`, `label`, `after` (a class this one is written after) and `carries` (the classes under it, for [composing values](markValue.docs.md)) |
| `cssHeld(options, ...values)`                                                                                                                   | A `HeldClass`: `className`, and `hold()`, which counts an element that uses it and returns the release. The rules leave the sheet when the count is zero                    |
| `createEntry(style)`, `findEntry(className)`, `adoptEntry(entry)`                                                                               | [Sheet entries](SheetEntry.docs.md) of this cache                                                                                                                           |
| `insertOnce(id, rules, layer?)`                                                                                                                 | Writes rules once under an id                                                                                                                                               |
| `getRules(id)`, `getFullRules(id)`                                                                                                              | The rules written under an id; the second declares every variable of a theme class                                                                                          |
| `insertTheme`, `insertRoot`, `insertRootSet`, `insertThemeSet`, `registerThemeSet`                                                              | The rules of theme classes and theme sets; the [engine](createEngine.docs.md) calls them                                                                                    |
| `markUsed(names)`, `usedVariables`                                                                                                              | The variables that a pruned theme class declares                                                                                                                            |
| `registerProperties`, `registerValues`, `setKeyframesTheme`                                                                                     | What the engine tells the cache about the theme                                                                                                                             |
| `insertKeyframes(name)`, `getAnimations(className)`                                                                                             | The `@keyframes` rules of the animations                                                                                                                                    |
| `compileGlobal(styles)`, `insertGlobal(global, options?)`                                                                                       | Makes `GlobalRules` (`id`, `rules`, `animations`) and writes them; the second returns the release                                                                           |
| `extract()`                                                                                                                                     | `{ css, ids }` of everything written and not removed                                                                                                                        |
| `extractPage(classNames, options?)`, `extractPageParts(...)`                                                                                    | The CSS of one page, see [`extractPageStyles`](extractPageStyles.docs.md)                                                                                                   |
| `withStyleOptions(options)`                                                                                                                     | This cache with other `StyleOptions`: `hasColorFallbacks`, `hasValueRepair`, `hasVendorPrefixes`                                                                            |
| `setStyleMemo(hasStyleMemo)`                                                                                                                    | Turns [the style memo](../../../docs/style-memo.md) on or off                                                                                                               |
| `prefix`, `hasLayers`, `hasBaseClass`, `hasPruning`, `hasScope`, `hasDevChecks`, `nonce`, `document`, `layerOrder`, `registered`, `fingerprint` | What the cache was made with, the style object of each class, and the stamp of its options                                                                                  |

`RootInsertOptions` and `GlobalInsertOptions` hold `isRendered` (default `false`): the rules belong to the pages that render them, not to every page.

`UmberCache`, `UmberSheet` and `SerializedRule` are the types of the cache of [`@umber-style/cache`](../../cache/src/createCache.docs.md), declared here so that one type serves every package.

## Examples

A class, and the CSS the cache holds:

```ts
const sheet = createMemorySheet()
const cache = createCache({ prefix: 'app', sheet })
const name = cache.css({ color: 'red' }, { margin: 0 })

const { css, ids } = cache.extract()
```

`onInsert` sees each new group of rules once:

```ts
const written: string[] = []
const cache = createCache({ sheet: createMemorySheet(), onInsert: (name) => written.push(name) })
const name = cache.css({ color: 'red' })
```

## Limits

- Classes are not removed, except those of `cssHeld`.
- A cache watches the children of the `<head>` and the `<body>` of its document; a style element added deeper is not read.
