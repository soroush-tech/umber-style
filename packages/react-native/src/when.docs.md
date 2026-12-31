# when() and whenScheme()

Keys of a style that hold only under a theme. See [Theme conditions](../../../docs/theme-conditions.md).

## API

```text
import { when, whenScheme } from '@umber-style/react-native'

when(theme): ThemeKey
when(name: string): ThemeKey
whenScheme(scheme: 'light' | 'dark'): SchemeKey
```

The keys are matched at render. `when(theme)` matches where the nearest provider was given this theme object, compared by identity (`colorScheme` is not used here); `when(name)` where the nearest provider with `themes` shows that name; `whenScheme` where the nearest provider's `colorScheme` is that one, else the platform's color scheme. `when(name)` throws a `TypeError` for a name that is not letters, digits, underscores and hyphens.

## Examples

The three keys in one style:

```tsx
const Card = styled(View)({
  ...at(when(dark), { borderWidth: 1 }),
  ...at(when('contrast'), { borderWidth: 2 }),
  [whenScheme('dark')]: { elevation: 0 },
})
```

## Limits

- Every theme condition that holds counts as equally near: under nested providers, where the web lets the nearer theme's rule win, here the one that came later wins.
