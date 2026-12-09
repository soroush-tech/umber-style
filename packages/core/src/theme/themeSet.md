# themeSet.ts

## What it does

Reads and checks the props of a provider that has several named themes (`themes`), and makes the blocks
of CSS that such a provider writes: `readThemeSet`, `createRootSetBlocks`, `createNestedSetBlocks`,
`hashThemeBlocks`, `createThemeSetRules` and `wrapRule`; and what a provider shows while a name is chosen:
`readKnownName`, `readShownName` and `readSwitchAttribute`. It knows no framework: every binding gives it its
props and writes what it returns, through the cache (`insertRootSet`, `insertThemeSet`) or, where there is
no cache (the browser part of a provider of the server components build), as text.

## Why it exists

The three bindings that have a provider of the web (React, React Native, Vue) need the same names, the same
errors and the same CSS for the same props, and `themeScript` needs the same names. One module owns the rules
so that none of them can drift.

## The logic

```mermaid
flowchart TD
  props["props of a provider"] --> has{"themes given?"}
  has -->|no| plain["undefined: the provider behaves as it always did"]
  has -->|yes| clash{"a theme object, isRoot or colorScheme too?"}
  clash -->|yes| fail["TypeError that says what to use"]
  clash -->|no| names{"names fit, none is system, default and theme are names, system has both names, switchKey is a string and nested?"}
  names -->|no| fail
  names -->|yes| def{"defaultTheme given?"}
  def -->|no, outermost or switchKey| fail
  def -->|no, a follower| inherit["completeThemeSet: take the default of the switch above, checked against its own names"]
  def -->|yes| settings
  inherit --> settings["ThemeSetSettings: names, default, attribute, storageKey, system, colorSchemes, switchKey"]
  settings --> where{"outermost?"}
  where -->|yes| root["createRootSetBlocks: :where(:root) default, a block per name, a media block for system"]
  where -->|no| kind{"switchKey?"}
  kind -->|no| follow["createNestedSetBlocks following: .class:not([attr]), @scope per other name, media plus scope for system"]
  fixed["createNestedSetBlocks switch: .class[attr=name] for each name, the whole theme of the name pruned to what is not the same everywhere"]
```

## What it guarantees

- A provider with no `themes` gets `undefined`, so the code that serves `theme` alone is not touched.
- Every error is a `TypeError` that names the prop to use. `switchKey` on the outermost provider is an error where
  the caller knows it is outermost (`isOutermost`); the server components build only knows it in the browser part.
- `theme` with `themes` is the name to show and must be one of the names: a theme object is the error. The name
  is not part of the settings (a name that changes must not make new ids or new rules); the provider reads it.
- The storage key of a switch is `umber-theme:<switchKey>`, else `umber-theme` (the page's, the key
  `themeScript` reads), unless `storageKey` is given.
- The color scheme of a name is `colorSchemes[name]`, else `light` for `light` and the name `system` picks for light,
  `dark` likewise, else none: a rule of such a name has no `color-scheme`.
- The ids are named by what the blocks write (`hashThemeBlocks`), so a server and a browser that write the same
  set give the same id.

## Decisions

- `defaultTheme` is optional on a nested provider with no `switchKey`: it follows the nearest switch, so it takes
  that switch's default (`inheritedDefault`: the page's, or the nearest `switchKey` provider's, `'system'`
  included) and its blocks are those of a provider given that default. It stays required on the outermost provider
  and on one with a `switchKey`, which hold a switch of their own. The inherited name is checked against the
  follower's own names like a given one, so a follower that holds only some names of the page gives its own
  default. A given default is taken as given and is not compared with the switch's: a follower with a subset of
  names legitimately differs, so a warning would be noise. `readThemeSetDraft` and `completeThemeSet` are
  `readThemeSet` in two steps, for the server components build, which cannot see the provider above: it reads the
  draft (default open) and the browser part completes it in the tree.

- A following nested provider declares a color scheme only when `colorSchemes` was given (`hasColorSchemes`):
  the page declares its own, and a rule for each nested provider would repeat it. One with a switch always does.
- A switch writes a variable only when it is not the same in every name and in every state of the provider
  above (`inherited`): a variable that is the same everywhere is left to the page, which gives that value
  whatever it shows. A variable the panel sets to one value in every name still gets a rule when the page's
  value differs between its states, so the panel never mixes with the page.
- A switch with `'system'` has no attribute until a name is chosen: `.class:not([attr])` holds the light
  choice and the dark choice sits under `prefers-color-scheme`. Followers inside it see the page's attribute
  until then (a limit).
- Removed: `mode`. An area that is always dark is a follower with `themes={{ light: dark, dark: dark }}`.
- A nested provider has the blocks of its default theme as the first rule and of every other name in `@scope`:
  a name it lacks shows its default. The `@scope` of a name stops at the next element with the attribute, so a
  follower inside a provider with a switch follows that one.
- Rejected: a bare `:host` rule. A shadow host takes the page's theme because custom properties inherit; a
  `:host([attr])` block exists only so that a host can carry the attribute itself.
- Rejected: an error for a `colorSchemes` key that is no name. Not asked for; the key is ignored.
