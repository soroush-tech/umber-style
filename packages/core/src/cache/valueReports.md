# valueReports.ts

## What it does

Three plain functions that say what a cache with the development checks says about the values it is
given (each takes the warner): `reportValues(owner, style)` warns about each value of a style that no CSS property takes
(`findInvalidValues`) and each `@scheme` key that names no scheme; `reportGlobalValues(styles)` does the
same for global styles, naming each by the key it is under; `createLeftOutReporter(label)` gives what
tells about a value given to `css` that is not a style.

## Why it exists

The class maker and the global rules both need to report, and neither is the owner of the wording of a
message. Without the checks (the warner is undefined) none of it runs: `createLeftOutReporter` gives
nothing, and the callers test `warnValue` before they call `reportValues`. They are plain functions, not a
factory, so they add no wrapper to the built core.

## The logic

```mermaid
flowchart TD
  values["reportValues(owner, style)"] --> nested["findNestedComposing: a composing value in a nested block"]
  values --> invalid["findInvalidValues: key and kind of each value no property takes"]
  invalid --> nan{"kind is NaN?"}
  nan -->|yes| hint["the message adds NAN_HINT: arithmetic on a token reference"]
  nan -->|no| plain["the plain message"]
  hint --> warn
  plain --> warn["warn(message, message): told once"]
  values --> scheme["findUnknownSchemeKeys: a key that names no scheme"]
  scheme --> warn
  globalValues["reportGlobalValues(styles)"] --> each["each key, each item: readEntryStyle, then reportValues"]
```

## What it guarantees

- A message is told once (the warner keys it by its text).
- A handle of a sheet made from a function of the theme in global styles is a `TypeError` from
  `readEntryStyle`, as it is everywhere a style is read.

## Decisions

- `NaN` is what arithmetic on a token gives in a style function, where the token is a reference, so its
  message says where it comes from and the ways out.

## Limits

- Only values are checked here; the page is checked by `checkLater` (`../dev/devChecks.ts`).
