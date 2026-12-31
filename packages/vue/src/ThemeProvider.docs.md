# ThemeProvider and useTheme()

Gives a subtree its theme. How themes merge is in [Themes](../../../docs/themes.md); several named themes and the page's switch are in [The root theme and switching](../../../docs/root-theme.md).

## API

```text
import { ThemeProvider, useTheme, themeClass } from '@umber-style/vue'

h(ThemeProvider, { theme }, slots)
h(ThemeProvider, { themes, defaultTheme: 'light' }, slots)
useTheme(): ComputedRef<Theme>
themeClass(theme, colorScheme?): string
```

The outermost provider renders no element and declares its theme on `:root`. A nested one renders a wrapper with `display: contents` and its theme classes; a `class` and other attributes given to it go to that wrapper.

| Prop with `theme` (`ThemeProviderProps`)                           | Default |
| ------------------------------------------------------------------ | ------- |
| `theme`: the theme, a part of it, or a function of the theme above | none    |
| `colorScheme`: `'light'`, `'dark'` or `'light dark'`               | none    |
| `as`: the element of the wrapper                                   | `'div'` |
| `isRoot`: renders no element, class or rule                        | `false` |

| Prop with `themes` (`ThemeSetProviderProps`)                 | Default                                                                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `themes`: a theme for each name; a name cannot be `system`   | required                                                                                                                  |
| `defaultTheme`: a name or `'system'`                         | outermost: `'system'` with `system`, else the first name; a follower: that of the switch above; required with `switchKey` |
| `theme`: the name to show, which controls the provider       | none                                                                                                                      |
| `switchKey`: makes a nested provider a switch of its own     | none                                                                                                                      |
| `colorSchemes`: a color scheme for each name                 | `light` and `dark`, and the names of `system`, have their own                                                             |
| `system`: `true`, or `{ light, dark }`, to follow the device | off, unless `defaultTheme="system"`                                                                                       |
| `attribute`, `storageKey`                                    | `'data-theme'`, `'umber-theme'`                                                                                           |
| `choices`: the theme choices of the request                  | none                                                                                                                      |
| `as`                                                         | `'div'`                                                                                                                   |

A provider with `themes` throws a `TypeError` for props that cannot make a set: no themes, a name or `defaultTheme` that is not allowed, `isRoot` or `colorScheme`, a bad `attribute` or `switchKey`, or a `switchKey` on the outermost provider. Vue components are not generic, so a name that is not one of `themes` is this error, not a type error.

Whether a provider is the outermost one, `isRoot` and `choices` are read once, in `setup`.

`useTheme`, called in `setup`, returns a computed ref of the real values: of the nearest provider, else the base theme (`serverTheme` or the theme of `createStyle`), else an empty object. Do not change what it holds. There is no theme context to import.

`themeClass` returns the classes that declare the variables of a theme, for an element of your own. `ThemeSet<T>` is the set a provider with `themes` holds: `names`, `defaultTheme`, `attribute`, `storageKey`, `system`, `colorSchemes` and `themes`.

## Examples

A nested provider changes one value:

```ts
const Primary = defineComponent({
  setup() {
    const current = useTheme()
    return () => h('p', current.value.palette.primary)
  },
})

const page = () =>
  h(ThemeProvider, { theme }, () => [
    h(Primary),
    h(ThemeProvider, { theme: { palette: { primary: '#c2410c' } } }, () => h(Primary)),
  ])
```

## Limits

- Under a nested provider the DOM has one more element.
- The outermost provider and one with `isRoot` have no element for a `class` or another attribute, which is dropped.
