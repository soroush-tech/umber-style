# ThemeScope and useThemeClass()

The wrapper of the nearest nested provider again, for content that a portal puts elsewhere. See [portals](../../../docs/themes.md#portal-content-themescope-and-usethemeclass).

## API

```text
import { ThemeScope, useThemeClass } from '@umber-style/react'

<ThemeScope>{children}</ThemeScope>
useThemeClass(): string | undefined
```

`ThemeScope` renders the element and classes of the wrapper around its `children`; under the outermost provider, or none, its children alone. It takes `children` only (`ThemeScopeProps`).

`useThemeClass` returns the classes of that wrapper, for an element of your own, or undefined.

In a bundle with no client build of the package, both throw an `Error` that says to import it in a client module.

## Examples

A menu in a portal keeps the theme of where it was written:

```tsx
function Menu() {
  return createPortal(
    <ThemeScope>
      <menu>Save</menu>
    </ThemeScope>,
    document.body
  )
}

function Name() {
  return <code>{useThemeClass()}</code>
}

const page = (
  <ThemeProvider theme={theme}>
    <ThemeProvider theme={dark}>
      <Menu />
      <Name />
    </ThemeProvider>
  </ThemeProvider>
)
```
