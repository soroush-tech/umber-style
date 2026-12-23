# units.ts

## What it does

`px(...values)`, `rem(...values)`, `em(...values)`, `ms(...values)`, `s(...values)`, `deg(...values)` and `turn(...values)`: a number written with its unit as the web has it
(`px(4)` is `'4px'`, `rem(1.5)` is `'1.5rem'`, `ms(200)` is `'200ms'`, `s(0.2)` is `'0.2s'`, `deg(45)` is `'45deg'`, `turn(0.25)` is `'0.25turn'`). One value gives one text; several
give an array in order (`px(0, 4)` is `['0px', '4px']`), for a scale of a theme or a responsive value. The
types are `SharedPx`, `SharedRem`, `SharedMs`, `SharedS`, `SharedDeg` and `SharedTurn`. These are the helpers of the web; the React Native
binding has its own with the same names, which give the numbers (and `rem` times the `remBase`).

## Why it exists

A theme has any shape, so a list of keys (`lengthKeys`, `timeKeys`) used to decide what is a length: a
number under those keys got `px` on the web, and a string got converted on React Native. A list given at
run time is invisible to the types. A value that says its unit where it is written needs no list:
`space: px(0, 4, 8)` is a scale on both platforms, and `SharedTheme` maps it to numbers by the value (#222).
`rem(n)` came first (#219); the key lists are deprecated and go in 1.0.

## The logic

```mermaid
flowchart TD
  start["px / rem / ms (...values)"] --> each["each value"]
  each --> num{"a number?"}
  num -->|no| type["throw TypeError"]
  num -->|yes| fin{"finite?"}
  fin -->|no| range["throw RangeError"]
  fin -->|yes| text["`${value}${unit}`"]
  text --> count{"exactly one value?"}
  count -->|yes| one["the text"]
  count -->|no| many["an array of the texts"]
```

## Decisions

- A value that is not a number is a `TypeError` and one that is not finite a `RangeError`, as the helpers
  of `calc.ts` reject bad input. Every value is checked, not the first only.
- No rounding: the text is the number as JavaScript writes it, so `px(0.1 * 3)` keeps its float noise.
- The overloads: one value is typed as one text, two or more as a tuple of the same length, and a spread
  of an array of unknown length as either (it is one text when the array has one item).
- `s()`, `deg()` and `turn()` (#281) are the same function with another unit, each with its own brand, accepted under any theme key. On React Native `s` is the number of milliseconds (`SharedTheme` maps `SharedS` to `number`), `deg` is the same text and `turn` is the degrees (`SharedTurn` maps to `SharedDeg`). None is registered with `@property` unless the theme asks: `registered: true` reads `'0.2s'` as a `<time>` and `'0.25turn'` as an `<angle>` (#280 decides whether they are registered by default).
- `px()` and `ms()` give a branded type (`SharedPx`, `SharedMs`: `${number}px` with a mark only these
  functions put on). A strict shared style takes `SharedPx` and still refuses a `'10px'` written by hand
  (#193), which a plain template type would take. `SharedRem` stays the plain template, as before.
- `em()` (#282) writes `'<n>em'`, `SharedEm`, the same text on both platforms: its length depends on the element's font size, so `SharedTheme` keeps it as it is and the React Native helper does not convert it: the binding reads it against a font size when a styled component renders (#283).
- The value is not computed with the `remBase`: a browser does that. Only React Native needs the base.
