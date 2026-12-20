# noDeprecatedOptions.ts

## What it does

`no-deprecated-options` reports the key `lengthKeys` or `timeKeys` in the options object given to
`createStyle` (its second argument) or `configure` (its first), imported from UmberStyle. The object is
the literal, or a `const` of the file that holds it. The report is at the property. In `recommended` and
`strict`, and in the oxlint preset.

## Why it exists

Both options are deprecated, warn in development, and go in 1.0: lengths and durations are written with
`px()`, `rem()` and `ms()`, and no list of keys says which numbers are lengths. The rule says it in the
editor and in CI.

```mermaid
flowchart TD
  callNode["CallExpression"] --> api{"createStyle or configure from UmberStyle?"}
  api -->|no| skip["skipped"]
  api -->|yes| args["options: argument 1 (createStyle) or 0 (configure), as an object"]
  args --> each["each property"]
  each --> key{"key is lengthKeys or timeKeys?"}
  key -->|yes| report["report the property, once"]
```

## Decisions

- **The argument position is part of the rule.** The first argument of `createStyle` is the theme, and a
  theme may have any key; only the options are checked.
- **No fix.** Removing the option is half of the work (the numbers it covered need `px()`); the message says
  both.
- The own-key test (`Object.hasOwn`) keeps a function called `toString` from being read as one of the two.
