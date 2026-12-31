# when() and whenScheme()

Keys of a style that hold only under a theme. See [Theme conditions](../../../docs/theme-conditions.md).

## API

```text
import { when, whenScheme } from '@umber-style/react'

when(theme, colorScheme?): ThemeKey
when(name: string): ThemeKey
whenScheme(scheme: 'light' | 'dark'): SchemeKey
```

`when(theme)` matches where the nearest theme is this theme, `when(name)` where the nearest switch shows that name, and `whenScheme` where the nearest color scheme is that one, else the system preference. `when(name)` throws a `TypeError` for a name that is not letters, digits, underscores and hyphens.

## Examples

The three keys in one style:

```tsx
const Card = styled.div({
  ...at(when(dark), { borderWidth: 1 }),
  ...at(when('contrast'), { borderWidth: 2 }),
  ...at(whenScheme('dark'), { boxShadow: 'none' }),
})
```

## Limits

- On the web the rules need `@scope`.
