# mergeStyles() and compileRules()

The serializer on its own: merge style objects and turn one into CSS rules, with no cache.

## API

```text
import { mergeStyles, readLabel, compileRules, DEFAULT_SCOPING } from '@umber-style/core'

mergeStyles(styles: readonly StyleObject[]): StyleObject
readLabel(style: StyleObject): string
compileRules(selector: string, style: StyleObject, hasColorFallbacks?: boolean, scoping?: Scoping, hasValueRepair?: boolean): string[]
```

`mergeStyles` merges left to right. A later key wins and moves to the end; a nested block (a selector or an at-rule) keeps its first place and is merged. `undefined`, `null` and `false` leave an earlier value. Labels are joined with `-`, each once. The `web` part of a style is merged over the rest and its `native` part is dropped.

`readLabel` returns the `label` of a style, or `''`.

`compileRules` returns flat rules for `selector`. `hasColorFallbacks` is `true` by default, `scoping` is `DEFAULT_SCOPING` (`{ prefix: 'css', hasScope: true }`) and `hasValueRepair` is `false`. It writes no vendor prefixes.

`StyleObject` is the style the serializer reads: each key to a `StyleValue`, which is a CSS value, a falsy value that is left out, a list of values (one declaration each) or a nested style. `Scoping` says how theme conditions are written: `prefix`, `hasScope` and `themeSet`, a `ThemeSetScope` (`attribute`, `schemes`, `defaultName`, `system`, `follow`).

## Examples

Two styles merged and compiled:

```ts
const merged = mergeStyles([
  { label: 'card', color: 'red', '&:hover': { opacity: 0.5 } },
  { label: 'link', color: 'blue', '&:hover': { color: 'navy' } },
])
const label = readLabel(merged) // 'card-link'
const rules = compileRules('.box', merged)
// ['.box{color:blue;}', '.box:hover{opacity:0.5;color:navy;}']
```
