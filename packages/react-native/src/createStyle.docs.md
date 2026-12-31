# createStyle()

A style for one theme shape, apart from the default one, with types inferred from the theme.

## API

```text
import { createStyle } from '@umber-style/react-native'

createStyle<T>(theme: T, options?: StyleOptions<T>): NativeStyle<T>
```

The options are those of the web, so that one call runs on both platforms, and two more. Only these are used:

| Option                                                                      | Default                                                |
| --------------------------------------------------------------------------- | ------------------------------------------------------ |
| `remBase`: the points that `1rem` is, in a theme and in a style             | `16`                                                   |
| `animated`: [the animated entry](animated.docs.md)                          | none                                                   |
| `hasInputMemo`: do not call a function style again for the same input       | `false`                                                |
| `lengthKeys` (deprecated, removed in 1.0): keys whose bare text is a number | `space`, `sizes`, `radii`, `fontSizes`, `borderWidths` |

In development one warning names each other option that was given.

`NativeStyle<T>` is what it returns. What takes a theme takes `T`; what reads one gets `NativeTheme<T>`, with its lengths as numbers.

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

[`useMediaQuery`](useMediaQuery.docs.md), [`Direction`](Direction.docs.md) and [`CacheProvider`](CacheProvider.docs.md) are direct imports only.

The values and types of the core that this package exports again, such as `defineTheme`, `variable` and `state`, are documented on the pages of [`@umber-style/core`](../../core/src/createEngine.docs.md), and `createCache` on that of [`@umber-style/cache`](../../cache/src/createCache.docs.md).

## Examples

A style with another base of `rem`:

```tsx
const { styled } = createStyle(theme, { remBase: 14 })
const Title = styled(Text)(({ theme }) => ({ color: theme.palette.primary }))
```
