# themeSet.ts

## What it does

Reads and checks the props of a provider that has several named themes (`themes`), and makes the blocks
of CSS that such a provider writes: `readThemeSet`, `createRootSetBlocks`, `createNestedSetBlocks`,
`hashThemeBlocks`, `createThemeSetRules` and `wrapRule`. It knows no framework: every binding gives it its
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
  has -->|yes| clash{"theme, isRoot or colorScheme too?"}
  clash -->|yes| fail["TypeError that says what to use"]
  clash -->|no| names{"names fit, none is system, default and mode are names, system has both names?"}
  names -->|no| fail
  names -->|yes| settings["ThemeSetSettings: names, default, attribute, storageKey, system, colorSchemes, mode"]
  settings --> where{"outermost?"}
  where -->|yes| root["createRootSetBlocks: :where(:root) default, a block per name, a media block for system"]
  where -->|no| kind{"mode?"}
  kind -->|no| follow["createNestedSetBlocks following: .class:not([attr]), @scope per other name, media plus scope for system"]
  kind -->|yes| fixed["createNestedSetBlocks fixed: .class[attr=mode], the whole theme of the mode"]
```

## What it guarantees

- A provider with no `themes` gets `undefined`, so the code that serves `theme` alone is not touched.
- Every error is a `TypeError` that names the prop to use. `mode` on the outermost provider is an error where
  the caller knows it is outermost (`isOutermost`); the server components build only knows it in the browser part.
- The color scheme of a name is `colorSchemes[name]`, else `light` for `light` and the name `system` picks for light,
  `dark` likewise, else none: a rule of such a name has no `color-scheme`.
- The ids are named by what the blocks write (`hashThemeBlocks`), so a server and a browser that write the same
  set give the same id.

## Decisions

- A following nested provider declares a color scheme only when `colorSchemes` was given (`hasColorSchemes`):
  the page declares its own, and a rule for each nested provider would repeat it. A fixed one always does.
- A nested provider has the blocks of its default theme as the first rule and of every other name in `@scope`:
  a name it lacks shows its default. The `@scope` of a name stops at the next element with the attribute, so a
  follower inside a fixed provider stays on that one.
- Rejected: a bare `:host` rule. A shadow host takes the page's theme because custom properties inherit; a
  `:host([attr])` block exists only so that a host can carry the attribute itself.
- Rejected: an error for a `colorSchemes` key that is no name. Not asked for; the key is ignored.
