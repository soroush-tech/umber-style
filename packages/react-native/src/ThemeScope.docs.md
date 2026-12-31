# ThemeScope and useThemeClass()

The names of the web's portal wrapper, so that one source runs on both.

## API

```text
import { ThemeScope, useThemeClass } from '@umber-style/react-native'

<ThemeScope>{children}</ThemeScope>
useThemeClass(): undefined
```

`ThemeScope` renders its `children` (`ThemeScopeProps`): a modal stays inside the React tree, so its content already reads the theme of the provider above it. `useThemeClass` is always undefined: there are no classes.

## Examples

The same component as on the web:

```tsx
function Menu() {
  return (
    <ThemeScope>
      <Text>{useThemeClass() ?? 'no class'}</Text>
    </ThemeScope>
  )
}
```

## Limits

- That a modal's content shows the theme of the nested provider above it was checked with a stand-in modal; the platform's `Modal` was not run.
