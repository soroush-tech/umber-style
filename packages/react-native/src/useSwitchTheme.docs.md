# useSwitchTheme() and useSelectTheme()

The switch of a provider with `themes`. See [switching](../../../docs/root-theme.md#switching-useswitchtheme-and-useselecttheme).

## API

```text
import { useSwitchTheme, useSelectTheme } from '@umber-style/react-native'

useSwitchTheme<Themes>(switchKey?: string): [name, setTheme]
useSelectTheme<Themes>(switchKey?: string): [current, setTheme, names]
```

With no key it is the switch of the page, else that of the nested provider with that `switchKey`. `Themes` limits the names in the types only; a name the provider does not have is ignored, with a warning in development.

The choice is kept in memory: nothing is stored. Until one is chosen the name is the default's (`'system'` for a switch that follows the platform by default), and `setTheme('system')` goes back to the platform. Under a controlled provider the name is the `theme` prop, and `setTheme` does not change what is shown.

`useSelectTheme` adds the names of the switch, with `'system'` last when it can follow the platform; the list is empty until the provider has mounted.

The types are `SwitchThemeName<Themes>`, `SwitchThemeResult<Themes>` and `SelectThemeResult<Themes>`.

## Examples

A toggle that shows the names:

```tsx
function Toggle() {
  const [name, setTheme] = useSwitchTheme<{ light: unknown; dark: unknown }>()
  const [, , names] = useSelectTheme()
  return (
    <Pressable onPress={() => setTheme(name === 'dark' ? 'light' : 'dark')}>
      <Text>
        {name} of {names.join(', ')}
      </Text>
    </Pressable>
  )
}

const page = (
  <ThemeProvider themes={{ light: theme, dark }} defaultTheme="light">
    <Toggle />
  </ThemeProvider>
)
```
