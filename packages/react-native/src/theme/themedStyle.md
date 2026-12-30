# themedStyle.ts

## What it does

The handles of a sheet made from a function of the theme (`style={sheet.card}`). `hasThemedEntry(style)`
says whether a `style` holds one, at any depth; `replaceHandles(style, theme)` replaces each with the
entry its sheet registered for `theme`.

## Why it exists

A handle names an entry and computes nothing: the theme is known only where it renders. A styled component
reads the theme (with `use`, so only in a render whose `style` holds a handle), replaces the handles, and
from there treats the entries as any entries: what depends on the window, the providers or the state of the
component is resolved by `../styled/styleProp.ts` from the parts the entry keeps (`../styled/entryParts.md`).
`../styled/styled.ts` is the only importer.

## The logic

```mermaid
flowchart TD
  render["a render of a styled component"] --> has{"hasThemedEntry(style)?"}
  has -->|no| same["the style as it is"]
  has -->|yes| theme["the theme of the nearest provider"]
  theme --> replace["replaceHandles: each handle -> sheet.prepare(theme).entries[key]; lists keep their shape"]
  replace --> missing{"no such name?"}
  missing -->|yes| err["TypeError: no style named"]
  missing -->|no| prop["styleProp.ts, as for any style"]
```

## The data

A handle's source is `{ sheet, key }` (`packages/core/src/sheet/themedEntry.ts` of the core); the sheet is
the one `StyleSheet.create` made, with `prepare(theme)` (its registration for that theme).

## What it guarantees

- A handle that comes or goes does not mount the component again: it renders the same element, but for the
  first entry with motion, as any motion in `style` (`../styled/styleProp.md`).
- A component given no handle reads no theme for it.

## Decisions

- The handle is replaced in the render of the styled component itself. Rejected: an inner component that
  resolves handles and renders the styled component again, which mounted the element again each time a
  handle came or went.

## Limits

- A handle inside a function `style` (a `Pressable`) is not seen.
