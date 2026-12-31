# defineTheme() and the marks

Writes the token modes of a theme into the theme. What each mode does is in [Tokens](../../../docs/tokens.md#modes-in-the-theme).

## API

```text
import { defineTheme, variable, fallback, val, asIs } from '@umber-style/core'

defineTheme(theme: T & { $modes?: ThemeModes<T> }): DefinedTheme<T>
variable(value: object) // also fallback, val, asIs
```

`variable`, `fallback`, `val` and `asIs` mark an object of a theme, and everything under it, with that mode, and return the same object. Each throws a `TypeError` for a value that is not an object, or is frozen or sealed.

`defineTheme` returns a copy of the theme with no marks, with the marks and your own `$modes` joined in `$modes`; your entry wins on the same path. The theme given is not changed. It throws a `TypeError` for a theme that is not an object, or a `$modes` that is not paths to modes.

- `TokenMode`: `'variable'` (the default), `'fallback'`, `'val'` or `'asIs'`. `'reference'`, `'inline'` and `'raw'` are the deprecated names of the last three.
- `ThemePath<T>`: the dotted paths of a theme, six levels deep.
- `ThemeModes<T>`: a mode for some of those paths.
- `DefinedTheme<T>`: the theme with `$modes`.

## Examples

The mark of each mode:

```ts
const theme = defineTheme({
  palette: { primary: '#1b5fd1' },
  zIndex: val({ modal: 1300 }),
  grid: asIs({ columns: 12 }),
  space: variable({ small: '4px' }),
  font: fallback({ body: 'serif' }),
})
const modes = theme.$modes
// { zIndex: 'val', grid: 'asIs', space: 'variable', font: 'fallback' }
```
