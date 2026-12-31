# themeScript() and themeAttributes()

Puts the chosen theme name on `<html>` before the first paint. The page set-up is in [applying the stored choice](../../../docs/root-theme.md#applying-the-stored-choice-themescript).

## API

```text
import { themeScript, themeAttributes } from '@umber-style/core'

themeScript(options: ThemeScriptOptions & { choices?: ThemeChoices }): string
themeAttributes(options: ThemeScriptOptions & { choices?: ThemeChoices }): Record<string, string>
```

| Option                                                                                       | Default                                       |
| -------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `names`: every theme name the page can show                                                  | required                                      |
| `defaultTheme`: one of `names`, or `'system'`                                                | `'system'` with `system`, else the first name |
| `attribute`: the attribute of `<html>`                                                       | `'data-theme'`                                |
| `storageKey`: the `localStorage` key                                                         | `'umber-theme'`                               |
| `system` (`SystemOption`): `true` for `light` and `dark`, or `SystemNames` `{ light, dark }` | only with `defaultTheme: 'system'`            |

`themeScript` returns the text of a script, with no `<script>` tag. The text depends on the options only, so a policy can allow it by hash. With `choices` it also corrects what the server wrote.

`themeAttributes` returns the attributes of `<html>` for a server: the chosen name, else the default, and none for the theme under a `'system'` default with nothing chosen. Where a plugin of `configure` gives the choices of a render (`themeCookie()` of `@umber-style/server/cookie`) and `choices` holds one, `data-umber-choices` is among them, which the browser hydrates with. `ThemeChoices` is the theme name, or `'system'`, by the encoded storage key of each switch.

Both throw a `TypeError` for `names` that are empty, hold `system` or another character than letters, digits, `_` and `-`, a bad `attribute` or `storageKey`, a `defaultTheme` that is not a name, or `system` names that are not in `names`.

## Examples

The script of a page, and the attributes for a chosen theme:

```ts
const options = { names: ['light', 'dark'], system: true }

const script = themeScript(options) // put it in a <script> in the <head>
const attributes = themeAttributes({ ...options, choices: { 'umber-theme': 'dark' } })
// { 'data-theme': 'dark' }
```
