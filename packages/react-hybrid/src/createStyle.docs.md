# createStyle() and the shared API

One source for the web and React Native. The entry is the React binding, or the React Native binding under the `react-native` export condition, and for the compiler it is one set of types with what both accept. See [One component source for web and mobile](../../../docs/style-sheets.md#one-component-source-for-web-and-mobile).

## API

```text
import { createStyle, createDefaultStyle, configure } from '@umber-style/react-hybrid'

createStyle<T, K>(theme: T, options?): SharedStyle<T, K>
createDefaultStyle(): SharedStyle<Theme> & { configure }
configure(options: DefaultStyleOptions & MotionOptions): void
```

The options are those of the web binding and `MotionOptions`: `animated` and `remBase`, which only React Native reads. `K` is the length keys of `lengthKeys` (deprecated), by default the five of the web.

`SharedStyleBase<T, K>` is what both platforms and server components have, and `SharedStyle<T, K>` adds `ThemeContext`, `ThemeScope` and `useThemeClass`. Under the `react-server` condition `createStyle` returns `SharedServerStyle<T, K>`, whose `useTheme` returns the base theme, and `readTheme` is its other name; React Native has no `readTheme`.

At run time each name is that of the binding of the platform:

| Names                                                     | Web                                                      | React Native                                                    |
| --------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------- |
| `styled`                                                  | [styled](../../react/src/styled.docs.md)                 | [styled](../../react-native/src/styled.docs.md)                 |
| `StyleSheet`, `useStyle`, `apply`                         | [StyleSheet](../../react/src/StyleSheet.docs.md)         | [StyleSheet](../../react-native/src/StyleSheet.docs.md)         |
| `css`                                                     | [css](../../react/src/css.docs.md)                       | [css](../../react-native/src/css.docs.md)                       |
| `withTheme`, `withStyle`                                  | [withTheme](../../react/src/withTheme.docs.md)           | [withTheme](../../react-native/src/withTheme.docs.md)           |
| `ThemeProvider`, `useTheme`, `ThemeContext`, `themeClass` | [ThemeProvider](../../react/src/ThemeProvider.docs.md)   | [ThemeProvider](../../react-native/src/ThemeProvider.docs.md)   |
| `ThemeScope`, `useThemeClass`                             | [ThemeScope](../../react/src/ThemeScope.docs.md)         | [ThemeScope](../../react-native/src/ThemeScope.docs.md)         |
| `useSwitchTheme`, `useSelectTheme`                        | [useSwitchTheme](../../react/src/useSwitchTheme.docs.md) | [useSwitchTheme](../../react-native/src/useSwitchTheme.docs.md) |
| `when`, `whenScheme`                                      | [when](../../react/src/when.docs.md)                     | [when](../../react-native/src/when.docs.md)                     |
| `keyframes`, `globalStyles`, `Global`                     | [Global](../../react/src/Global.docs.md)                 | [Global](../../react-native/src/Global.docs.md)                 |
| `Direction`                                               | [Direction](../../react/src/Direction.docs.md)           | [Direction](../../react-native/src/Direction.docs.md)           |
| `useMediaQuery`                                           | [useMediaQuery](../../react/src/useMediaQuery.docs.md)   | [useMediaQuery](../../react-native/src/useMediaQuery.docs.md)   |
| `useStyleValue`                                           | [useStyleValue](../../react/src/useStyleValue.docs.md)   | [useStyleValue](../../react-native/src/useStyleValue.docs.md)   |
| `CacheProvider`, `createCache`                            | [CacheProvider](../../react/src/CacheProvider.docs.md)   | [CacheProvider](../../react-native/src/CacheProvider.docs.md)   |

`ThemeScript` is the React binding's [`ThemeScript`](../../react/src/ThemeScript.docs.md) on the web, and renders nothing on React Native. `setNonceSource` is [that of the core](../../core/src/setNonceSource.docs.md); React Native reads nothing of it. `createCache` is [that of `@umber-style/cache`](../../cache/src/createCache.docs.md).

The marks of a theme, `variable`, `fallback`, `val`, `asIs` and `defineTheme`, are [those of the core](../../core/src/defineTheme.docs.md). Web-only members (`getEngine`, `engine`, `cache`) are not in these types: import them from `@umber-style/react`.

## Examples

One component for both platforms:

```tsx
const { styled, ThemeProvider } = createStyle(theme)
const Box = styled(View)(({ theme }) => ({ padding: theme.space[2] }))

const page = (
  <ThemeProvider theme={theme}>
    <Box />
  </ThemeProvider>
)
```
