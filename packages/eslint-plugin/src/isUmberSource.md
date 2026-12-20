# isUmberSource.ts

## What it does

`isUmberSource(source)` says whether an import source is UmberStyle's: `umber-style`, a subpath of it
(`umber-style/react`), or a package of the scope (`@umber-style/core`, `@umber-style/react/internal`).

## Why it exists

The rules match imports from these sources only (the epic of the plugin, #238): a `styled` of another
library, or a `css` of the user's own, is never reported. The test of the source is one place, so no
rule has its own idea of what counts.

## The logic

```mermaid
flowchart TD
  source["import source"] --> exact{"umber-style?"}
  exact -->|yes| yes["true"]
  exact -->|no| sub{"starts with umber-style/ ?"}
  sub -->|yes| yes
  sub -->|no| scope{"starts with @umber-style/ ?"}
  scope -->|yes| yes
  scope -->|no| no["false"]
```

## Decisions

- A prefix test on the string, with the slash: `umber-styles` and `umber-style-extra` are other
  packages. A relative path is never a match, even if it ends in `umber-style`.
- Whether a given identifier came from such a source (the binding behind it) is not here: it needs the
  scope of the file, and the first rule that needs it (#240) writes it.
