# ThemeProvider and useTheme()

Gives a subtree its theme. How themes merge is in [Themes](../../../docs/themes.md); several named themes and the page's switch are in [The root theme and switching](../../../docs/root-theme.md).

## API

```text
import { ThemeProvider, useTheme, ThemeContext, themeClass } from '@umber-style/react'

<ThemeProvider theme={theme}>
<ThemeProvider themes={themes} defaultTheme="light">
useTheme(): Theme
readTheme(): Theme                 // server components build only
themeClass(theme, colorScheme?): string
```

The outermost provider renders no element and declares its theme on `:root`. A nested one renders a wrapper with `display: contents` and its theme classes.

| Prop with `theme` (`WebThemeProviderProps`)                        | Default       |
| ------------------------------------------------------------------ | ------------- |
| `theme`: the theme, a part of it, or a function of the theme above | none          |
| `colorScheme`: `'light'`, `'dark'` or `'light dark'`               | none          |
| `className`, `as`: the class and element of the wrapper            | none, `'div'` |
| `isRoot`: renders no element, class or rule                        | `false`       |

| Prop with `themes` (`WebThemeSetProviderProps`)              | Default                                                                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `themes`: a theme for each name; a name cannot be `system`   | required                                                                                                                  |
| `defaultTheme`: a name or `'system'`                         | outermost: `'system'` with `system`, else the first name; a follower: that of the switch above; required with `switchKey` |
| `theme`: the name to show, which controls the provider       | none                                                                                                                      |
| `switchKey`: makes a nested provider a switch of its own     | none                                                                                                                      |
| `colorSchemes`: a color scheme for each name                 | `light` and `dark`, and the names of `system`, have their own                                                             |
| `system`: `true`, or `{ light, dark }`, to follow the device | off, unless `defaultTheme="system"`                                                                                       |
| `attribute`, `storageKey`                                    | `'data-theme'`, `'umber-theme'`                                                                                           |
| `choices`: the theme choices of the request                  | none                                                                                                                      |
| `className`, `as`                                            | none, `'div'`                                                                                                             |

A provider with `themes` throws a `TypeError` for props that cannot make a set: no themes, a name or `defaultTheme` that is not allowed, `isRoot` or `colorScheme`, a bad `attribute` or `switchKey`, or a `switchKey` on the outermost provider.

`useTheme` returns the real values: of the nearest provider, else the base theme (`serverTheme` or the theme of `createStyle`), else an empty object. In a server component it is the base theme; `readTheme` is its other name there. Do not change what it returns.

`ThemeContext` is the React context of the theme of the nearest provider, undefined with none. `themeClass` returns the classes that declare the variables of a theme, for an element of your own.

`ThemeProviderProps<T>` and `ThemeSetProviderProps<T, N>` are the props that every platform has. `ThemeSet<T>` is the set a provider with `themes` holds: `names`, `defaultTheme`, `attribute`, `storageKey`, `system`, `colorSchemes` and `themes`.

## Examples

A nested provider changes one value:

```tsx
function Primary() {
  return <p>{useTheme().palette.primary}</p>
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

## Limits

- Under a nested provider the DOM has one more element.
