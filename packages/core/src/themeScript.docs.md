# themeScript() and themeAttributes()

Puts the chosen theme name on `<html>` before the first paint. The page set-up is in [applying the stored choice](../../../docs/root-theme.md#applying-the-stored-choice-themescript).

## API

```text
import { themeScript, themeAttributes } from '@umber-style/core'

themeScript(options: ThemeScriptOptions): string
themeAttributes(options: ThemeScriptOptions): Record<string, string>
```

| Option                                                                                       | Default                                       |
| -------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `names`: every theme name the page can show                                                  | required                                      |
| `defaultTheme`: one of `names`, or `'system'`                                                | `'system'` with `system`, else the first name |
| `attribute`: the attribute of `<html>`                                                       | `'data-theme'`                                |
| `storageKey`: the `localStorage` key                                                         | `'umber-theme'`                               |
| `system` (`SystemOption`): `true` for `light` and `dark`, or `SystemNames` `{ light, dark }` | only with `defaultTheme: 'system'`            |

Neither takes the theme choices of a request: they read those of the render. That is inside `withThemeCookies` of [`@umber-style/server/request`](../../server/src/request.docs.md), under Next.js after [`await readThemeChoices()`](../../next/src/cookie.docs.md), and in Nuxt where the module calls them.

`themeScript` returns the text of a script, with no `<script>` tag. Where a plugin of `configure` gives the choices of a render (`themeCookie()` of `@umber-style/server/cookie`), and under Next.js after `readThemeChoices()`, it also corrects what the server wrote. No choice of a request is in the text, so a policy can allow it by hash.

`themeAttributes` returns the attributes of `<html>` for a server: the chosen name, else the default, and none for the theme under a `'system'` default with nothing chosen. Where a plugin of `configure` gives a choice of the render, `data-umber-choices` is among them, which the browser hydrates with. `ThemeChoices` is the theme name, or `'system'`, by the encoded storage key of each switch.

Both throw a `TypeError` for `names` that are empty, hold `system` or another character than letters, digits, `_` and `-`, a bad `attribute` or `storageKey`, a `defaultTheme` that is not a name, or `system` names that are not in `names`.

## Examples

The script of a page, and the attributes of `<html>` with no choice of a request:

```ts
const options = { names: ['light', 'dark'], system: true }

const script = themeScript(options) // put it in a <script> in the <head>
const attributes = themeAttributes({ ...options, defaultTheme: 'dark' })
// { 'data-theme': 'dark' }
```

## Limits

- The choices are those of the render: outside `withThemeCookies`, or under Next.js before `readThemeChoices()` or in a client component, `themeAttributes` gives the default.
- `withThemeCookies` needs `node:async_hooks`.
