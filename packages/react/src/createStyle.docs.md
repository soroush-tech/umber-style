# createStyle() and bindEngine()

A style for one theme shape, apart from the default one: its own engine, and types inferred from the theme. See [two ways to get the API](../../../docs/react.md#two-ways-to-get-the-api).

## API

```text
import { createStyle, bindEngine } from '@umber-style/react'

createStyle<T>(theme: T, options?: StyleOptions<T>): WebStyle<T>
bindEngine<T>(engine: Engine<T>, options?: ServerStyleOptions, contexts?): WebStyle<T>
```

`StyleOptions<T>` is the [engine options](../../core/src/createEngine.docs.md), with `engine` to share one (the other engine options are then not used), and `hasServerStyleElements` of `ServerStyleOptions` (default `true`): a server render of a client component also renders the `<style>` elements of its classes.

`bindEngine` makes the same over an engine you made. `contexts` are those of the engine's prefix unless given.

`WebStyle<T>` is what both return:

| Member                                                    | Page                                   |
| --------------------------------------------------------- | -------------------------------------- |
| `styled`                                                  | [styled](styled.docs.md)               |
| `StyleSheet`, `useStyle`, `apply`                         | [StyleSheet](StyleSheet.docs.md)       |
| `css`                                                     | [css](css.docs.md)                     |
| `withTheme`, `withStyle`                                  | [withTheme](withTheme.docs.md)         |
| `ThemeProvider`, `useTheme`, `ThemeContext`, `themeClass` | [ThemeProvider](ThemeProvider.docs.md) |
| `ThemeScope`, `useThemeClass`                             | [ThemeScope](ThemeScope.docs.md)       |
| `when`, `whenScheme`                                      | [when](when.docs.md)                   |
| `keyframes`, `globalStyles`, `Global`                     | [Global](Global.docs.md)               |
| `useStyleValue`                                           | [useStyleValue](useStyleValue.docs.md) |
| `useCache`                                                | [CacheProvider](CacheProvider.docs.md) |
| `engine`, `cache`                                         | the engine and its cache               |

`Style<T, E>` is what every platform's style has, with `E` the entry of a sheet. `ServerStyle<T>` is the style of the server components build: `useTheme` is a plain function that returns the base theme, `readTheme` is its other name, and there is no `ThemeContext`, `ThemeScope` or `useThemeClass`.

`Theme` is the theme type of the default style. It extends the core's [`Theme`](../../core/src/Theme.docs.md).

The values and types of the core that this package exports again, such as `add`, `alpha`, `px` and `defineTheme`, are documented on the pages of [`@umber-style/core`](../../core/src/createEngine.docs.md), and `createCache` on that of [`@umber-style/cache`](../../cache/src/createCache.docs.md).

## Examples

A style of its own, and one over an engine you made:

```tsx
const { styled, engine } = createStyle(theme, { prefix: 'doc' })
const Title = styled.h1(({ theme }) => ({ color: theme.palette.primary }))

const engineOfMine = createEngine(theme, { prefix: 'mine' })
const mine = bindEngine(engineOfMine)
```
