# writtenSides.ts

## What it does

Keeps the rule of CSS that a later style replaces an earlier one, for the sides that a plugin renames. It
remembers the style that the plugins made another of (`rememberOrigin`), and takes out of an earlier style a key
that a later one wrote too (`dropReplacedSides`).

## Why it exists

Under right to left `rtl()` gives `left: 0` as `start: 0`, and `left: keep(0)` as `end: 0`. Each style of an
element goes through the plugins alone, and the platform merges them by key. So `left: keep(0)` over an inherited
`left: 0` set both sides, and the element stretched between them, where the web and left to right have one `left`
(#456).

The plugins could not be run over the merged style: the styles of a component are registered and remembered one
by one, and those of the `style` prop go through another function of the plugin (`nativeSides`).

## The logic

```mermaid
flowchart TD
  made["the plugins made another style"] --> keep["its origin is remembered: the style as written, and the function"]
  list["the styles of an element, before its ems are read"] --> marked{"a marked value in an origin?"}
  marked -->|no| same["the same list"]
  marked -->|yes| back["from the last style to the first: each key as written, and the keys it was made"]
  back --> other{"a later style wrote the key, and was given another key for it?"}
  other -->|no| note["noted as the later one, unless it wrote nothing"]
  other -->|yes| again["the earlier style is made again without the key, once for those keys"]
```

## What it guarantees

- With no `keep()` or `dir()` in the styles of the element nothing is compared: two plain sides get one key.
- The key that is compared is the one that was written. What a plugin makes of it is asked of the plugin, for the key
  alone, so nothing here knows which keys name a side.
- The style made again is the same object in every render, as the one it stands for is.
- A side of `dir()` that is left out writes nothing and replaces nothing: the earlier style shows, as before.

## Limits

- A style that is copied after the plugins loses its origin: one of the `style` prop that holds a plain value of
  `useStyleValue`, in an app with no animated entry.
- `StyleSheet.flatten` of an app over entries of `useStyle` merges them by the made keys.
