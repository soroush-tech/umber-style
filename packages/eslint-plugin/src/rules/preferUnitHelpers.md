# preferUnitHelpers.ts

## What it does

`prefer-unit-helpers` reports a length or a duration written as text in a theme and fixes it into the
helper: `'4px'` is `px(4)`, `'1.5rem'` is `rem(1.5)`, `'150ms'` is `ms(150)`, `'0.2s'` is `ms(200)`. The fix
adds the import (`unitHelpers.ts`). In `recommended` and `strict`, and in the oxlint preset.

## Why it exists

`px()`, `rem()` and `ms()` give the same text on the web and a number on React Native, and the types of
shared code take them for a length (`SharedPx`) where a string written by hand is an error. The text works
on the web today; the helper works everywhere, and says its unit where it is written.

```mermaid
flowchart TD
  themes["findThemes: each theme object"] --> walk["walkTheme: each literal"]
  walk --> text{"a string that is a whole number + px, rem, ms or s?"}
  text -->|no| keep["left alone"]
  text -->|yes| unit{"unit"}
  unit -->|"px, rem, ms"| same["helper = unit, the number as written, normalized"]
  unit -->|s| ms["ms, the number times 1000"]
  same --> fix["report with createCallFix, or without a fix if the name is taken"]
  ms --> fix
```

## Decisions

- **Whole values only.** `'4px 8px'`, `'calc(1rem + 2px)'`, `'100%'`, `'1em'` and `'4'` are not matched: a
  helper writes one number and one unit.
- **Seconds are converted.** `ms()` takes milliseconds only, so `'0.2s'` is `ms(200)`, the same duration.
  The product goes through `toPrecision(12)` so that `1.005s` is `ms(1005)` and not `1004.9999999999999`.
  `s` is checked after `ms` in the pattern, so `'150ms'` is never read as seconds.
- **The number is normalized**: `'4.0px'` is `px(4)` and `'.5rem'` is `rem(0.5)`. The text on the web is the
  same value.
- **Any depth, any key.** Unlike the lengths keys of the engine, text with a unit says its unit wherever it
  is, so there is no key list here.
- Template literals and strings built by code are not read: no value for the tree to see.
