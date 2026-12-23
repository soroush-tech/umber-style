# preferUnitHelpers.ts

## What it does

`prefer-unit-helpers` reports a length or a duration written as text in a theme and fixes it into the
helper of the unit it is written in: `'4px'` is `px(4)`, `'1.5rem'` is `rem(1.5)`, `'-0.05em'` is
`em(-0.05)`, `'150ms'` is `ms(150)`, `'0.2s'` is `s(0.2)`. The fix adds the import (`unitHelpers.ts`). In
`recommended` and `strict`, and in the oxlint preset.

## Why it exists

The helpers give the same text on the web, and the types of shared code take them for a length or a
duration (`SharedPx`) where a string written by hand is an error. The text works on the web today; the
helper works everywhere, and says its unit where it is written. On React Native `px`, `rem`, `ms` and `s`
give a number; `em` stays text in the theme until a styled component reads it, which the message for em
text says.

```mermaid
flowchart TD
  themes["findThemes: each theme object"] --> walk["walkTheme: each literal"]
  walk --> text{"a string that is a whole number + px, rem, em, ms or s?"}
  text -->|no| keep["left alone"]
  text -->|yes| same["helper = the unit, the number as written, normalized"]
  same --> fix["report with createCallFix, or without a fix if the name is taken"]
```

## Decisions

- **Whole values only.** `'4px 8px'`, `'calc(1rem + 2px)'`, `'100%'` and `'4'` are not matched: a helper
  writes one number and one unit.
- **The unit is the author's** (#284). `'0.2s'` is `s(0.2)`, not `ms(200)`: the web keeps the text that was
  written.
- **Angles are not matched.** `'45deg'` and `'0.25turn'` are neither lengths nor durations, though `deg()`
  and `turn()` exist.
- **The number is normalized**: `'4.0px'` is `px(4)` and `'.5rem'` is `rem(0.5)`. The text on the web is the
  same value.
- **Any depth, any key.** Unlike the lengths keys of the engine, text with a unit says its unit wherever it
  is, so there is no key list here.
- Template literals and strings built by code are not read: no value for the tree to see.
