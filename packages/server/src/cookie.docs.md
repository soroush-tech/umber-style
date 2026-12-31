# themeCookie() and readThemeChoices()

Keeps the theme choice in a cookie, and reads it on a server. How to set it up is in [theme cookies](../../../docs/root-theme.md#the-chosen-theme-from-a-server-theme-cookies).

## API

```text
import { themeCookie, readThemeChoices } from '@umber-style/server/cookie'

themeCookie(): CachePlugin
readThemeChoices(cookieHeader: string | undefined | null): ThemeChoices
```

`themeCookie` takes no options. It returns a plugin for `configure({ plugins })`. On a server it writes nothing, and a document that takes no cookie is left as it is: it throws nothing. It also gives the providers the choices of the page they render: on a server those of [`withThemeCookies`](request.docs.md), in a browser those that `themeAttributes` put on `<html>`.

`readThemeChoices` takes the `Cookie` header of a request and returns the choices by the key of each switch. With no header it returns an empty object. It throws nothing.

### The cookie

One cookie for each switch:

| Part       | Value                                                                                                                                        |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Name       | `umber.` and the storage key, encoded: `umber.umber-theme` for the page, `umber.umber-theme%3Apanel` for a provider with `switchKey="panel"` |
| Value      | The theme name, or `system`                                                                                                                  |
| Attributes | `Path=/; SameSite=Lax; Max-Age=31536000` (a year), and `Secure` on https. No `Domain`. There are no options                                  |

The plugin writes it at `setTheme` and at each mount of a switch, and only when it differs, so a page that only loads sets no cookie again. Where nothing is stored (also after `setTheme('system')` under a `'system'` default) it expires the cookie. An app that adds the plugin gets cookies for choices that are already stored at the next page load.

`readThemeChoices` takes only cookies with the prefix, a key and a value of the form the plugin writes; of a name that is there twice, the first counts. The header is input of a request: a name that a switch does not have is ignored, and no character that could end a script element gets through.

Types: `ThemeChoices` and `CachePlugin` of the core, exported again.

## Examples

The plugin in the one `configure` of the app:

```ts
configure({ plugins: [themeCookie()] })
```

## Limits

- Theme cookies were run in jsdom and in Chromium only: see [The root theme and switching](../../../docs/root-theme.md#limits).
