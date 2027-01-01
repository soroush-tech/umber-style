# useSwitchTheme() and useSelectTheme()

The switch of a provider with `themes`. See [switching](../../../docs/root-theme.md#switching-useswitchtheme-and-useselecttheme).

## API

```text
import { useSwitchTheme, useSelectTheme } from '@umber-style/vue'

useSwitchTheme<Themes>(switchKey?: string): [name, setTheme]
useSelectTheme<Themes>(switchKey?: string): [current, setTheme, names]
```

Call them in `setup`. `name`, `current` and `names` are read-only refs. With no key it is the switch of the page, else that of the nested provider with that `switchKey`. `Themes` limits the names in the types only; a name the provider does not have is ignored, with a warning in development.

`name` is undefined in a server render and until the component is mounted (unless the request had a [theme cookie](../../../docs/root-theme.md#the-chosen-theme-from-a-server-theme-cookies) for the switch), then the stored choice, else the default's name. `setTheme` stores the choice and the provider writes the attribute, and no styled component renders again. Where the switch can follow the device, `setTheme('system')` returns to it: under a `'system'` default the stored choice and the attribute are removed, under a named one `'system'` is stored and written as the attribute. Under a controlled provider the name is the `theme` prop, and `setTheme` does not change what is shown.

`useSelectTheme` adds the names of the switch, with `'system'` last when it can follow the device; the list is empty until the component is mounted.

The types are `SwitchThemeName<Themes>`, `SwitchThemeResult<Themes>` and `SelectThemeResult<Themes>`.

## Examples

A picker and a toggle under one provider:

```ts
const Picker = defineComponent({
  setup() {
    const [current, setTheme, names] = useSelectTheme()
    return () =>
      h(
        'select',
        {
          value: current.value,
          onChange: (event: Event) => setTheme((event.target as HTMLSelectElement).value),
        },
        names.value.map((name) => h('option', { key: name }, name))
      )
  },
})

const Toggle = defineComponent({
  setup() {
    const [name, setTheme] = useSwitchTheme<{ light: unknown; dark: unknown }>()
    return () =>
      h('button', { onClick: () => setTheme(name.value === 'dark' ? 'light' : 'dark') }, name.value)
  },
})

const page = () =>
  h(ThemeProvider, { themes: { light: theme, dark }, defaultTheme: 'light' }, () => [
    h(Picker),
    h(Toggle),
  ])
```
