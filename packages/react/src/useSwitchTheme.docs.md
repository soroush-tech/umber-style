# useSwitchTheme() and useSelectTheme()

The switch of a provider with `themes`. See [switching](../../../docs/root-theme.md#switching-useswitchtheme-and-useselecttheme).

## API

```text
import { useSwitchTheme, useSelectTheme } from '@umber-style/react'

useSwitchTheme<Themes>(switchKey?: string): [name, setTheme]
useSelectTheme<Themes>(switchKey?: string): [current, setTheme, names]
```

With no key it is the switch of the page, else that of the nested provider with that `switchKey`. `Themes` limits the names in the types only; a name the provider does not have is ignored, with a warning in development.

`name` is undefined in a server render and during hydration (unless the request had a [theme cookie](../../../docs/root-theme.md#the-chosen-theme-from-a-server-theme-cookies) for the switch), then the stored choice, else the default's name. `setTheme` stores the choice and writes the attribute, and no styled component renders again. Where the switch can follow the device, `setTheme('system')` returns to it: under a `'system'` default the stored choice and the attribute are removed, under a named one `'system'` is stored and written as the attribute. Under a controlled provider the name is the `theme` prop, and `setTheme` does not change what is shown.

`useSelectTheme` adds the names of the switch, with `'system'` last when it can follow the device; the list is empty until the provider has mounted.

The types are `SwitchThemeName<Themes>`, `SwitchThemeResult<Themes>` and `SelectThemeResult<Themes>`. Both are hooks: the server components build exports them as client references.

## Examples

A picker and a toggle under one provider:

```tsx
function Picker() {
  const [current, setTheme, names] = useSelectTheme()
  return (
    <select value={current} onChange={(event) => setTheme(event.target.value)}>
      {names.map((name) => (
        <option key={name}>{name}</option>
      ))}
    </select>
  )
}

function Toggle() {
  const [name, setTheme] = useSwitchTheme<{ light: unknown; dark: unknown }>()
  return <button onClick={() => setTheme(name === 'dark' ? 'light' : 'dark')}>{name}</button>
}

const page = (
  <ThemeProvider themes={{ light: theme, dark }} defaultTheme="light">
    <Picker />
    <Toggle />
  </ThemeProvider>
)
```
