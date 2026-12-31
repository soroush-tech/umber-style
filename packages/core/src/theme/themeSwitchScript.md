# themeSwitchScript.ts

## What it does

`themeSwitchScript(options)` returns the text of a tiny inline script, with no `<script>` tag around it, for
the element of a nested provider that has its own switch. Rendered as the first child of that element, it
reads the stored choice (`localStorage`, the key of the switch) and, when that is one of the names, sets the
attribute of the element that holds it (`document.currentScript.parentElement`) before the element is painted.

## Why it exists

`themeScript` puts the name on `<html>` for the page. A panel with its own switch has its own stored choice and
its own element, which the head cannot name: the script has to sit inside the element. This is the same
text-builder (`checkScriptOptions` and `embedScriptSettings` of `themeScript.ts`), so a name or a key cannot
break out of the script, and the text depends on the options only, so a policy can allow it by hash.

## The logic

```mermaid
flowchart TD
  options["names, attribute, storageKey, system, defaultTheme, choices"] --> checked{"valid?"}
  checked -->|no| error["TypeError"]
  checked -->|yes| text["the fixed text with the settings as one escaped JSON object"]
  text --> run["runs in the page, as the first child of the element"]
  run --> read["localStorage.getItem(key) in a try"]
  read --> known{"one of the names it writes?"}
  known -->|yes| set["parentElement.setAttribute(attribute, stored)"]
  known -->|no| served{"were choices given?"}
  served -->|no| none["nothing is set: the server's default stays"]
  served -->|yes| correct["set the default, or remove the attribute under a 'system' default"]
```

## What it guarantees

- It sets the attribute only when a choice is stored: a known name, or `'system'` where the device is followed
  under a named default (the CSS of the marked element picks). The markup of the server (the default) stays
  otherwise, and under a `'system'` default there is no attribute until a name is chosen.
- It is the script of `themeScript` (`createChoiceScript`), on another element, with no default unless `choices`
  was passed: the server may then have rendered a stale choice, so the script writes the default, or removes the
  attribute under a `'system'` default.
- It never throws in the page: a blocked or missing storage is nothing stored.
- The settings are validated at call time with the messages of `themeScript`, labelled `themeSwitchScript`.

## Decisions

- **`document.currentScript.parentElement`**, not an id or a selector: no id has to be unique, and two panels
  with the same names each find their own element.
- **The default storage key is `umber-theme`** only because the options share `themeScript`'s; the provider
  always passes `umber-theme:<switchKey>` or its own `storageKey`.

## Limits

- It needs a parser-run script: inserted by a client-side render it does not run (the store takes the default).
