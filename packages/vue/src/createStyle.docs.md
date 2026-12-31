# createStyle() and bindEngine()

A style for one theme shape, apart from the default one: its own engine, and types inferred from the theme.

## API

```text
import { createStyle, bindEngine } from '@umber-style/vue'

createStyle<T>(theme: T, options?: StyleOptions<T>): Style<T>
bindEngine<T>(engine: Engine<T>): Style<T>
```

`StyleOptions<T>` is the [engine options](../../core/src/createEngine.docs.md), with `engine` to share one (the other engine options are then not used). `bindEngine` makes the same over an engine you made.

`Style<T>` is what both return:

| Member                                    | Page                                   |
| ----------------------------------------- | -------------------------------------- |
| `styled`                                  | [styled](styled.docs.md)               |
| `StyleSheet`, `useStyle`, `apply`         | [StyleSheet](StyleSheet.docs.md)       |
| `css`                                     | [css](css.docs.md)                     |
| `ThemeProvider`, `useTheme`, `themeClass` | [ThemeProvider](ThemeProvider.docs.md) |
| `ThemeScope`, `useThemeClass`             | [ThemeScope](ThemeScope.docs.md)       |
| `when`, `whenScheme`                      | [when](when.docs.md)                   |
| `keyframes`, `globalStyles`, `Global`     | [Global](Global.docs.md)               |
| `useStyleValue`                           | [useStyleValue](useStyleValue.docs.md) |
| `useCache`                                | [CacheProvider](CacheProvider.docs.md) |
| `engine`, `cache`                         | the engine and its cache               |

The values and types of the core that this package exports again, such as `add`, `alpha`, `px` and `defineTheme`, are documented on the pages of [`@umber-style/core`](../../core/src/createEngine.docs.md), and `createCache` on that of [`@umber-style/cache`](../../cache/src/createCache.docs.md).

## Examples

A style of its own, and one over an engine you made:

```ts
const { styled, engine } = createStyle(theme, { prefix: 'doc' })
const Title = styled.h1(({ theme }) => ({ color: theme.palette.primary }))

const engineOfMine = createEngine(theme, { prefix: 'mine' })
const mine = bindEngine(engineOfMine)
```
