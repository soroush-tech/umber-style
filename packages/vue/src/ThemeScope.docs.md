# ThemeScope and useThemeClass()

The wrapper of the nearest nested provider again, for content that a teleport puts elsewhere. See [portals](../../../docs/themes.md#portal-content-themescope-and-usethemeclass).

## API

```text
import { ThemeScope, useThemeClass } from '@umber-style/vue'

h(ThemeScope, null, slots)
useThemeClass(): ComputedRef<string | undefined>
```

`ThemeScope` renders the element and classes of the wrapper around its default slot; under the outermost provider, or none, the slot alone. It takes no prop.

`useThemeClass`, called in `setup`, returns a computed ref of the classes of that wrapper, for an element of your own, or of undefined.

## Examples

A teleported menu keeps the theme of where it was written:

```ts
const Menu = () => h(Teleport, { to: 'body' }, [h(ThemeScope, null, () => h('menu', 'Save'))])

const Name = defineComponent({
  setup() {
    const className = useThemeClass()
    return () => h('code', className.value)
  },
})

const page = () =>
  h(ThemeProvider, { theme }, () => h(ThemeProvider, { theme: dark }, () => [h(Menu), h(Name)]))
```

## Limits

- Teleported content without `ThemeScope` sees the outer theme.
