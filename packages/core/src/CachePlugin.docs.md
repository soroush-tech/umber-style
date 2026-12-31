# Cache plugins

A plugin is given each declaration that a cache writes, before it becomes text. `rtl()` of [`@umber-style/rtl`](../../rtl/src/rtl.docs.md) is one. Plugins are given to `configure({ plugins })` of a binding; `createCache` of the core takes none.

## API

```text
import type { CachePlugin } from '@umber-style/core'
```

| Member of `CachePlugin`                  | What it is                                                                                                                                                                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                                   | Part of the stamp of the cache's options                                                                                                                                                                                                  |
| `declaration(property, value, selector)` | Returns a `PluginResult`: one `PluginDeclaration` `[property, value, condition?]`, a list of them, or undefined to keep the declaration. `value` is text, or a [marked value](markValue.docs.md)                                          |
| `conditions?`                            | The conditions the plugin writes under, the default first                                                                                                                                                                                 |
| `fallback?`                              | An at-rule under which the default condition is also written in the rule itself                                                                                                                                                           |
| `createSheet?(page, options)`            | The sheet of the cache, or undefined. `PluginSheetOptions` is `prefix`, `nonce` and `onReject`                                                                                                                                            |
| `connect?(cache)`                        | Called once for each cache made with the plugin                                                                                                                                                                                           |
| `findBase?(request)`                     | The base class of a component as a `PluginBase` (`baseClass`, `leading`, `propsFrom?`), or undefined. `PluginBaseRequest` is `options`, `cache`, `styles`, `view`, `readBaseRefs`, `makeBase` and `makeInherited`. Experimental until 1.0 |
| `takeServerRules?(rules, sheet)`         | Given the `components` rules a server sent, each a `PluginServerRule` (`text`, `classes`). Experimental until 1.0                                                                                                                         |
| `takeThemeChoice?(storageKey, name)`     | Called in a browser with the choice of a theme switch                                                                                                                                                                                     |
| `readThemeChoices?()`                    | The theme choices that the page being rendered is rendered with, or undefined                                                                                                                                                             |

The plugins are asked in order. `createSheet`, `findBase` and `readThemeChoices` take the first answer.

## Examples

A plugin that changes one property and leaves the rest:

```ts
const upper: CachePlugin = {
  name: 'upper',
  declaration: (property, value) =>
    property === 'color' && typeof value === 'string' ? [property, value.toUpperCase()] : undefined,
}
```
