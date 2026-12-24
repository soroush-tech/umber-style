# themeSet.ts

## What it does

Reads and checks the props of a provider that has several named themes (`themes`): `readThemeSet` (the CSS
that such a provider writes is made by `themeSetBlocks.ts`); and what a provider shows while a name is chosen:
`readKnownName`, `readShownName` and `readSwitchAttribute`. It knows no framework: every binding gives it its
props.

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
  clash -->|no| read["readSystemNames: the pair of `system`, or of a system default, else none (the device is not followed)"]
  read --> names{"names fit, none is system, default and theme are names, a followed pair is in them, switchKey is a string and nested?"}
  names -->|no| fail
  names -->|yes| def{"defaultTheme given?"}
  def -->|no, switchKey| fail
  def -->|no, outermost| implicit["readImplicitDefault: 'system' when the device is followed, else the first name"]
  implicit --> settings
  def -->|no, a follower| inherit["completeThemeSet: take the default, and the system pair, of the switch above, checked against its own names"]
  def -->|yes| settings
  inherit --> settings["ThemeSetSettings: names, default, attribute, storageKey, system, colorSchemes, switchKey"]
  settings --> blocks["themeSetBlocks.ts writes the CSS of the set"]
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

## Decisions

- `defaultTheme` is optional on a nested provider with no `switchKey`: it follows the nearest switch, so it takes
  that switch's default (`inheritedDefault`: the page's, or the nearest `switchKey` provider's, `'system'`
  included) and its blocks are those of a provider given that default. The outermost provider given none has
  `readImplicitDefault`: `'system'` when the device is followed, else the first name. It stays
  required on a provider with a `switchKey`. The inherited name is checked against the
  follower's own names like a given one, so a follower that holds only some names of the page gives its own
  default. A given default is taken as given and is not compared with the switch's: a follower with a subset of
  names legitimately differs, so a warning would be noise. `readThemeSetDraft` and `completeThemeSet` are
  `readThemeSet` in two steps, for the server components build, which cannot see the provider above: it reads the
  draft (default open) and the browser part completes it in the tree.

- `readShownName(settings, name, isDeviceDark)` gives `system.dark` for `'system'` on a dark device: what
  `useTheme()` reads, which no CSS rule tells.
- Removed: `mode`. An area that is always dark is a follower with `themes={{ light: dark, dark: dark }}`.
- Rejected: an error for a `colorSchemes` key that is no name. Not asked for; the key is ignored.
