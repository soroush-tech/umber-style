# createTokens() and mergeDeep()

Turns a theme into variable references and the declarations that give them values. An [engine](createEngine.docs.md) does it for you. The ideas are in [Tokens](../../../docs/tokens.md).

## API

```text
import { createTokens, mergeDeep, findMissingPaths } from '@umber-style/core'

createTokens<T>(theme: T, options?: TokenOptions, reportKeyword?: KeywordReport, reportMark?: MarkReport, reportBare?): Tokens<T>
mergeDeep<T>(base: T, override: DeepPartial<T> | undefined): T
findMissingPaths(theme: object, paths: Iterable<string>): string[]
```

| Option of `TokenOptions`                                                              | Default                                                    |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `prefix`: before every variable name                                                  | `''`                                                       |
| `modes`: a `TokenMode` for a dotted path, `*` standing for one key                    | every token is a `variable`                                |
| `registered`: paths that get an `@property` rule, with `true` or a `RegisteredSyntax` | none                                                       |
| `rawKeys` (deprecated: use mode `asIs`): top-level keys kept as they are              | `['breakpoints', 'components']`                            |
| `lengthKeys` (deprecated: use `px()`): top-level keys whose numbers are px            | `['space', 'sizes', 'radii', 'fontSizes', 'borderWidths']` |
| `timeKeys` (deprecated: use `ms()`): paths whose numbers are ms                       | `['motion.duration']`                                      |

`Tokens<T>` is `refs` (the theme with references, typed `ThemeRefs<T>` when you need the type), `declare(theme)`, `readKept(theme)`, `createView(realTheme)`, `findNames(paths)` and `registrations`.

A token whose value is `inherit`, `initial`, `unset`, `revert` or `revert-layer` is written as itself; `reportKeyword` is told when a mode asked for a variable. `reportMark` is told of a mark that `defineTheme` did not read.

`RegisteredSyntax` is `<color>`, `<length>`, `<number>`, `<percentage>`, `<length-percentage>`, `<angle>`, `<time>` or `*`. A `TypeError` is thrown for a syntax that cannot be inferred or a base value that cannot be its initial value.

`mergeDeep` merges plain objects key by key and replaces everything else; `undefined` keeps `base`. `findMissingPaths` returns the paths that the theme does not have.

## Examples

References, declarations, a merge and a check of paths:

```ts
const theme = { palette: { primary: 'blue', text: 'black' }, space: [0, 4] }
const tokens = createTokens(theme, { prefix: 'ds' })

const color = tokens.refs.palette.primary // 'var(--ds-palette-primary)'
const declared = tokens.declare({ space: [0, 8] }) // { '--ds-space-0': '0', '--ds-space-1': '8px' }
const merged = mergeDeep(theme, { palette: { primary: 'navy' } })
const missing = findMissingPaths(theme, ['palette.primary', 'palette.accent']) // ['palette.accent']
```
