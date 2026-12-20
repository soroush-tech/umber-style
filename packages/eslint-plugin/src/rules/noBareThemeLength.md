# noBareThemeLength.ts

## What it does

`no-bare-theme-length` reports a number with no unit under a length key of a theme: `space`, `sizes`,
`radii`, `fontSizes` and `borderWidths` at the top of the theme, at any depth beneath (arrays, objects),
and under `motion.duration` (a duration). `0` is allowed: it is the same with or without a unit. A negative
number is read with its sign. The message says to write `px(n)` (or `rem(n)`), or `ms(n)` for a duration. Each report has a
suggestion, not a fix, that wraps the number (`unitHelpers.ts` adds the import). In `recommended` and
`strict`, and in the oxlint preset.

## Why it exists

The engine gives such a number `px` (or `ms`) from `lengthKeys` and `timeKeys` and warns about it in
development (#222), and in 1.0 both options are gone: the unit comes from where a value is used. The rule
says it where the code is written, before the warning, and in a build that never runs the development checks.

```mermaid
flowchart TD
  themes["findThemes"] --> walk["walkTheme: literal, path"]
  walk --> key{"path starts with a default length key, or is motion.duration?"}
  key -->|no| keep["left alone"]
  key -->|yes| number{"a number, not 0?"}
  number -->|no| keep
  number -->|yes| report["report; suggestion: wrap in px() or ms()"]
```

## Decisions

- **A suggestion, not a fix.** `4` might be meant as `rem(0.25)`, or as a factor that the author wants to
  keep a number; the rule does not know the unit the author meant, only the one the engine would give.
  `px` is the suggestion because it is the engine's.
- **The default keys only.** The `lengthKeys` option of the same call, when it replaces the list, is not
  read: it is itself reported by `no-deprecated-options`, and the fix for both is the helpers. Reading it
  would add a second set of rules for a thing that goes away in 1.0.
- `motion.duration` is exact: `motion.easing` and a `duration` somewhere else are not durations.
- A number that is not a number literal (`+4`, `4n`, a call, an identifier) is not reported.
