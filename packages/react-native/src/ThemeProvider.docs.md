# ThemeProvider and useTheme()

Gives a subtree its theme. How themes merge is in [Themes](../../../docs/themes.md); several named themes are in [The root theme and switching](../../../docs/root-theme.md).

## API

```text
import { ThemeProvider, useTheme, ThemeContext, themeClass } from '@umber-style/react-native'

<ThemeProvider theme={theme}>
<ThemeProvider themes={themes} defaultTheme="light">
useTheme(): NativeTheme<Theme>
themeClass(theme, colorScheme?): string    // always ''
```

A provider renders no element, outermost or nested: the theme reaches styles as real values through context, and a change of theme renders the subtree again.

| Prop with `theme` (`ThemeProviderProps`)                           | Default |
| ------------------------------------------------------------------ | ------- |
| `theme`: the theme, a part of it, or a function of the theme above | none    |
| `colorScheme`: `'light'`, `'dark'` or `'light dark'`               | none    |
| `children`                                                         | none    |
| `className`, `isRoot`                                              | ignored |

| Prop with `themes` (`ThemeSetProviderProps`)                   | Default                                                                                                                     |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `themes`: a theme for each name; a name cannot be `system`     | required                                                                                                                    |
| `defaultTheme`: a name or `'system'`                           | outermost: `'system'` with `system`, else the first name; a follower: that of the provider above; required with `switchKey` |
| `theme`: the name to show, which controls the provider         | none                                                                                                                        |
| `switchKey`: makes a nested provider a switch of its own       | none                                                                                                                        |
| `colorSchemes`: a color scheme for each name                   | `light` and `dark`, and the names of `system`, have their own                                                               |
| `system`: `true`, or `{ light, dark }`, to follow the platform | off, unless `defaultTheme="system"`                                                                                         |
| `attribute`, `storageKey`, `className`                         | accepted and ignored                                                                                                        |

The name shown is `theme` if given, else the one chosen with [`useSwitchTheme`](useSwitchTheme.docs.md) (the outermost provider is the switch of the page, a nested one with a `switchKey` has its own), else `defaultTheme`; a nested provider with no `switchKey` shows the name of the provider above. For `'system'` the platform's color scheme picks the name, and the provider renders again when it changes. Props that cannot make a set throw a `TypeError`, as on the web.

`useTheme` returns the real values, with the lengths as numbers: of the nearest provider, else the base theme (`serverTheme` or the theme of `createStyle`), else an empty object. `ThemeContext` is the React context of that theme, undefined with no provider above. `themeClass` returns `''`: there are no classes. `ThemeSet<T>` is the set a provider with `themes` holds: `names`, `defaultTheme`, `attribute`, `storageKey`, `system`, `colorSchemes` and `themes`.

## Examples

A nested provider changes one value:

```tsx
function Primary() {
  return <Text>{useTheme().palette.primary}</Text>
}

const page = (
  <ThemeProvider theme={theme}>
    <Primary />
    <ThemeProvider theme={{ palette: { primary: '#c2410c' } }}>
      <Primary />
    </ThemeProvider>
  </ThemeProvider>
)
```
