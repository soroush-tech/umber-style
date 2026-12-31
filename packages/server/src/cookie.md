# cookie.ts

## What it does

The cookie side of server-rendered theme choices. `themeCookie()` is a plugin of `configure` that keeps the
choice of each theme switch in a cookie; `readThemeChoices(cookieHeader)` reads the `Cookie` header of a
request back as `ThemeChoices`, which `ThemeScript` and `themeAttributes` take as `choices`. The plugin also
gives the providers the choices of the page (`CachePlugin.readThemeChoices`): from the source that was set
(`choiceSource.md`), else from `<html>` in a browser.

## Why it exists

A choice is stored in `localStorage`, which no server sees. A server can only render the chosen theme from
something the request carries. The core writes no cookie: it tells a plugin what a switch has stored
(`CachePlugin.takeThemeChoice`), and this file is that plugin, so an app without it has no cookie.

## The data

One cookie for each switch: `umber.` and the storage key as `toChoiceKey` encodes it, the bare theme name (or
`system`) as the value, with `Path=/; SameSite=Lax; Max-Age=31536000`, and `Secure` on https. No `Domain`,
and no options.

## The logic

```mermaid
flowchart TD
  told["takeThemeChoice(storageKey, name)"] --> page{"a document?"}
  page -->|no| nothing["nothing: a server, React Native"]
  page -->|yes| same{"the cookie holds name already (or no cookie and no name)?"}
  same -->|yes| keep["nothing is written"]
  same -->|no| name{"a name?"}
  name -->|yes| write["write it for a year"]
  name -->|no| expire["expire it: Max-Age=0"]
  ask["the plugin's readThemeChoices()"] --> source["the source, else readRecordedChoices of &lt;html>"]
  source --> some{"any?"}
  some -->|no| undef["undefined"]
  some -->|yes| give["those"]
  header["readThemeChoices(header)"] --> split["each pair between semicolons"]
  split --> ours{"name starts with umber., key and value fit, key not read yet?"}
  ours -->|yes| take["choices[key] = value"]
  ours -->|no| skip["left out"]
```

## Invariants and decisions

- **The browser never reads the cookie for a render.** It hydrates with what the server rendered with, which
  `<html>` records: a page built ahead of time was rendered with none, whatever the browser's cookie says.
- **No choice at all is undefined**, so a server with an empty request and a browser with no record render the
  same text of the inline script.
- **This file imports no Node module**: the browser loads it. `request.ts` does.
- **The set-up module is shared by the server and the browser**, so nothing here reads a browser global when it
  loads, and the plugin does nothing without a `document`.
- **The header is input of a request.** A key holds only what `toChoiceKey` makes, a value only the characters
  of a theme name, so the choices can be written into a script element as JSON. The result is made with
  `Object.fromEntries`: a key named `__proto__` is an own property and changes no prototype. A value that is no
  name of a switch is ignored later, by the reader of the choices.
- **Of a name that is there twice the first counts**: a browser sends the cookie with the longer path first.
- **Written only when it differs**, so a page that only loads sets no cookie again. The year is therefore
  counted from the last change of the choice.
- **A document that refuses cookies** (a sandboxed frame) throws on read or write: caught, and the choice
  stays in `localStorage`.
- The plugin's name, `theme-cookie`, is stable: `configure` compares plugins by name.

## Limits

- Cookies are shared by every port of one host; `localStorage` is not.
- Nothing follows a cookie that another tab or a server changes: the next mount or `setTheme` writes it again.
- A choice that only the memory of a page holds (a blocked `localStorage`) is written at `setTheme`, and
  expired at the next mount that finds nothing stored.
