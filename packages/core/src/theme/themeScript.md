# themeScript.ts

## What it does

`themeScript(options)` returns the text of an inline script, with no `<script>` tag around it. Run in the
head, before the body is parsed, it puts the name of the theme on `<html>` as an attribute
(`data-theme` by default), so the first paint already has it: the stored choice, else the default. The React
and Vue bindings render it as `ThemeScript`; a page that is not built by either puts the text in a `<script>`
itself.

## Why it exists

A stored choice (dark, say) lives in `localStorage`, which a server cannot read. Applying it after the page
hydrates flashes the wrong theme. A script that runs while the document is still being parsed applies it
before the first paint. A server that renders with the choices of the request (`themeChoices.md`)
writes the attribute itself; the script then also corrects a stale one. The text is made here, once, so that every binding and every hand-written page
shares one script that is tested, and so that the options reach it as data, never as concatenated text.

## The logic

```mermaid
flowchart TD
  options["options"] --> checked{"names, attribute, storageKey, defaultTheme and system valid?"}
  checked -->|no| error["TypeError"]
  checked -->|yes| embed["one settings object, JSON, with < and the line separators escaped"]
  embed --> text["the fixed script text with the settings in it"]
  text --> run["in the page"]
  run --> read["read localStorage[storageKey] in a try"]
  read --> known{"one of the names it writes?"}
  known -->|yes| set["set the attribute to it"]
  known -->|no| base{"a named default?"}
  base -->|yes| written["set the attribute to the default"]
  base -->|no| served{"a plugin gives choices, or the page source has a value?"}
  served -->|no| nothing["nothing is written: a 'system' default, which the CSS follows"]
  served -->|yes| removed["remove the attribute that the server wrote"]
```

## What it guarantees

- **The attribute holds a name whenever the default is one**: the stored choice, else the default. Under a
  `'system'` default it is set for a stored choice only, and with none the CSS follows the system, live.
- **The names it writes** (`readScriptNames`) are `names`, and `'system'` where the device is followed
  (`system`) under a named default: the CSS of the marked element then picks by media query. No script resolves
  a name or reads `matchMedia`.
- **Where a server may have rendered a choice the script corrects it**: with nothing valid stored it writes
  the default, or removes the attribute under a `'system'` default. That is where a plugin of `configure` gives
  the choices of a render (`hasChoiceReader`) or the page source has a value, `{}` included
  (`choiceListeners.md`). Neither depends on the cookies of a visitor, so a request with none has the same text
  as one with some, and a policy's hash holds. Elsewhere the text is what it always was.
- **It never throws in the page.** A blocked or missing storage is nothing stored.
- **The text depends only on the options**, so a content security policy can allow it by hash, and the
  hash is stable between builds and requests.
- **No option can break out of the script.** Options are validated, embedded with `JSON.stringify` as one
  object, `<` becomes `<` (so `</script>` cannot occur) and the line separators `U+2028` and `U+2029`
  are escaped. The settings are put into the template with a replacement function, so a `$` in a name is
  never read as a replacement pattern. The body holds no `<` of its own.

## Decisions

- **The checks and the escaping are exported** (`checkScriptOptions`, `embedScriptSettings`) for `themeSwitchScript`,
  the script of a nested provider's own switch, which must embed names and keys the same way.
- **Following the device is opt-in** (#305): `system` (`true` or the two names) or `defaultTheme: 'system'`
  (`readSystemNames`); left out, `defaultTheme` is `'system'` with `system`, else the first name. A followed pair
  must be in `names`, whatever the default.
- **The text of the body** is made by `createChoiceScript(element, isCorrecting)`, which `themeSwitchScript`
  uses too, with no default unless it corrects: the element of a provider holds it in its markup.
- **The options and their defaults are read by `readScriptOptions`**, for `themeScript` and `themeAttributes`.
- **`system` is not a name**: it is the keyword of `defaultTheme`, so a name `system` is rejected.
- **A name is letters, digits, underscores and hyphens** (`/^[A-Za-z0-9_-]+$/`), because a page writes it into a CSS attribute selector, `:root[data-theme="<name>"]`.
- **The defaults, the attribute pattern, the name pattern and the `'system'` keyword are named exports of the module** (not of the package entry), for the provider to share.
- **The attribute is `data-` only** (`/^data-[a-z0-9-]+$/`): it cannot be `class`, `style` or an event handler.
- **Default storage key `umber-theme`**, default attribute `data-theme`.
- **The settings are validated at call time**, in the one place that makes the text, rather than escaped
  in each binding.

## Limits

- The stored value is read as plain text; a JSON-encoded value is not a name.
- A page styled by hand, with no provider, has to write the `prefers-color-scheme` rule for `'system'` itself.
- Whether the script runs before the first paint depends on where it is placed (in the head, not
  `async` or `defer`); the function cannot check it.
