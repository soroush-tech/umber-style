# themeScript.ts

## What it does

`themeScript(options)` returns the text of an inline script, with no `<script>` tag around it. Run in the
head, before the body is parsed, it puts the name of the theme to show on `<html>` as an attribute
(`data-theme` by default), so the first paint already has it. The React and Vue bindings render it as
`ThemeScript`; a page that is not built by either puts the text in a `<script>` itself.

## Why it exists

A stored choice (dark, say) lives in `localStorage`, which a server cannot read. Applying it after the page
hydrates flashes the wrong theme. A script that runs while the document is still being parsed applies it
before the first paint. The text is made here, once, so that every binding and every hand-written page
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
  read --> known{"one of names?"}
  known -->|yes| set["set the attribute to it"]
  known -->|no| base{"defaultTheme is system?"}
  base -->|no| fixed["the attribute gets defaultTheme"]
  base -->|yes| media["matchMedia dark? in a try"]
  media -->|dark| dark["the attribute gets system.dark"]
  media -->|light, throws or missing| light["the attribute gets system.light"]
```

## What it guarantees

- **The attribute is always set**, to a name from `names`: the stored one, else the default, else the one
  the system picks. A page therefore styles the default theme with `:where(:root)` (specificity 0) and every
  other theme with `:root[data-theme="<name>"]`; the rule of a non-default theme wins by specificity, and the
  default's own name never needs a rule. Before the script runs, or with scripting off, the attribute is
  absent and the page shows the default of `:where(:root)`.
- **It never throws in the page.** A blocked or missing storage, and a missing or throwing `matchMedia`,
  fall back to the default (the light name for `'system'`).
- **The text depends only on the options**, so a content security policy can allow it by hash, and the
  hash is stable between builds and requests.
- **No option can break out of the script.** Options are validated, embedded with `JSON.stringify` as one
  object, `<` becomes `<` (so `</script>` cannot occur) and the line separators `U+2028` and `U+2029`
  are escaped. The settings are put into the template with a replacement function, so a `$` in a name is
  never read as a replacement pattern.

## Decisions

- **The checks and the escaping are exported** (`checkScriptOptions`, `embedScriptSettings`) for `themeSwitchScript`,
  the script of a nested provider's own switch, which must embed names and keys the same way.
- **`'system'` is a `defaultTheme` and maps through `system`**, `{ light, dark }`, default `light` and
  `dark`, both required to be in `names`. Rejected: guessing from `names`, and a third stored value
  `'system'` that follows the system on every load (a choice the provider of #179 can add).
- **`system` is not a name**: it is the keyword of `defaultTheme`, so a name `system` is rejected.
- **A name is letters, digits, underscores and hyphens** (`/^[A-Za-z0-9_-]+$/`), because a page writes it into a CSS attribute selector, `:root[data-theme="<name>"]`.
- **The defaults, the attribute pattern, the name pattern and the `'system'` keyword are named exports of the module** (not of the package entry), for the provider to share.
- **The attribute is `data-` only** (`/^data-[a-z0-9-]+$/`): it cannot be `class`, `style` or an event handler.
- **Default storage key `umber-theme`**, default attribute `data-theme`.
- **The settings are validated at call time**, in the one place that makes the text, rather than escaped
  in each binding.

## Limits

- The stored value is read as plain text; a JSON-encoded value is not a name.
- With `'system'`, a later change of the system preference is not followed: the script runs once.
- Whether the script runs before the first paint depends on where it is placed (in the head, not
  `async` or `defer`); the function cannot check it.
