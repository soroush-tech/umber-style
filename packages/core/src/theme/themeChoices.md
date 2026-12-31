# themeChoices.ts

## What it does

`ThemeChoices` is the theme choices of one request as plain data: the encoded storage key of each switch and the
name, or `'system'`, chosen for it. `toChoiceKey` encodes a storage key, `readGivenChoice` takes the choice of
one set out of the data, and `themeAttributes` gives the attributes of `<html>` for them.

## Why it exists

A server cannot read `localStorage`. An app that learns the choices another way (a request carries them) can
render them, so the HTML already is what the browser will show. The bindings and `themeAttributes` read the data
through one function, so that all of them accept the same values. No provider renders `<html>`, so the app
spreads `themeAttributes(...)` on it.

## The logic

```mermaid
flowchart TD
  data["choices"] --> given{"choices given?"}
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

## What it guarantees

- A value is taken only when it is a name of the set, or `'system'` for a set that follows the device. Anything
  else, an inherited member of the object included, is no choice.
- The key is `encodeURIComponent` of the storage key, with `!`, `'`, `(`, `)` and `*` encoded too.
- `themeAttributes` checks its options as `themeScript` does and throws a `TypeError` labelled
  `themeAttributes`.

## Decisions

- **The data is keyed by the storage key**, the one thing a provider, `ThemeScript` and `themeAttributes` share.
- **`themeAttributes` reads the default as the provider does** (`readScriptOptions`, `readSwitchAttribute`).

## Limits

- What `themeAttributes` returns is the app's own attribute on `<html>`. When the app renders it again with other
  choices (a refresh with another cookie value), its framework writes that value, over what the switch wrote.
  Nothing here can stop that.
- A storage key that holds an unpaired surrogate cannot be encoded: `toChoiceKey` throws a `URIError`.
