# themeChoices.ts

## What it does

`ThemeChoices` is the theme choices of one request as plain data: the encoded storage key of each switch and the
name, or `'system'`, chosen for it. `toChoiceKey` encodes a storage key, `readGivenChoice` takes the choice of
one set out of the data, and `themeAttributes` gives the attributes of `<html>` for them. `readChoiceEntries` keeps
the pairs that have the form of a choice, and `readRecordedChoices` reads the record of them that
`themeAttributes` put on `<html>`.

## Why it exists

A server cannot read `localStorage`. An app that learns the choices another way (a request carries them) can
render them, so the HTML already is what the browser will show. `themeAttributes` takes none as an option: it
reads those of the render (`readPageChoices`, `choiceListeners.md`). The bindings and `themeAttributes` read the data
through one function, so that all of them accept the same values. No provider renders `<html>`, so the app
spreads `themeAttributes(...)` on it.

## The logic

```mermaid
flowchart TD
  data["readPageChoices: the page source, else a plugin"] --> given{"any choices?"}
  given -->|no| none["no choice"]
  given -->|yes| key["value = choices[toChoiceKey(storageKey)]"]
  key --> system{"'system'?"}
  system -->|yes| follows{"the set follows the device?"}
  follows -->|yes| taken["'system'"]
  follows -->|no| none
  system -->|no| known{"a name of the set?"}
  known -->|yes| name["that name"]
  known -->|no| none
  taken --> attr["themeAttributes: readSwitchAttribute(set, choice)"]
  name --> attr
  none --> attr
  attr --> out["{ [attribute]: name or default }, or {} under a 'system' default with no name"]
```

## The record on `<html>`

The browser must hydrate with what the server rendered with, which the cookie may no longer say and which the
theme script may have changed on the theme's attribute. `themeAttributes` therefore also writes
`data-umber-choices`, `key=name` pairs with spaces between.

```mermaid
flowchart TD
  attributes["themeAttributes"] --> reader{"readRenderChoices: a plugin gives choices of this render?"}
  reader -->|no| none["no record: the attributes as ever"]
  reader -->|yes| any{"a pair of the form of a choice?"}
  any -->|no| none
  any -->|yes| record["data-umber-choices"]
  record --> browser["readRecordedChoices: the plugin, at hydration"]
```

Only from what a plugin gives (`readRenderChoices`), so an app that has none gets the HTML it had, and under
Next.js, whose choices come from the page source and reach the browser in the payload, there is none. The record holds all the choices, not
only that of the switch `themeAttributes` was asked about, so that nested switches have theirs. It was chosen
over a line in the theme script, whose text depends on the options only, so that a policy can allow it by hash.

## What it guarantees

- A value is taken only when it is a name of the set, or `'system'` for a set that follows the device. Anything
  else, an inherited member of the object included, is no choice.
- The key is `encodeURIComponent` of the storage key, with `!`, `'`, `(`, `)` and `*` encoded too.
- A choice is a key of the form `toChoiceKey` makes and a value of the characters of a theme name; of a key that
  is there twice the first counts. Readers of cookies use the same check (`readChoiceEntries`).
- `themeAttributes` checks its options as `themeScript` does and throws a `TypeError` labelled
  `themeAttributes`.

## Decisions

- **No option for the choices.** Whoever has the request says so once (`withThemeCookies`,
  `readThemeChoices` of Next.js, the Nuxt module), and `themeAttributes` and `themeScript` read it, so the
  attribute, the script and the providers of one render cannot be given different ones.
- **The data is keyed by the storage key**, the one thing a provider, `ThemeScript` and `themeAttributes` share.
- **`themeAttributes` reads the default as the provider does** (`readScriptOptions`, `readSwitchAttribute`).

## Limits

- A page whose `<html>` does not get the attributes hydrates with no choices.
- What `themeAttributes` returns is the app's own attribute on `<html>`. When the app renders it again with other
  choices (a refresh with another cookie value), its framework writes that value, over what the switch wrote.
  Nothing here can stop that.
- A storage key that holds an unpaired surrogate cannot be encoded: `toChoiceKey` throws a `URIError`.
