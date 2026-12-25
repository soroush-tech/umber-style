# units.ts

## What it does

Reads numbers and lengths out of strings, and turns the strings of a native style that are lengths or plain
numbers into numbers. It exports the default `rem` base (16), `readNumber`, `toLength`, `convertValues`, and
two key lists, `LENGTH_KEYS` and `NUMBER_KEYS`, and `LENGTH_KEY_SET`, every key whose string is a length
(`em.ts` reads it too).

## Why it exists

React Native styles take numbers (density-independent pixels) where the web takes `'8px'` or `'1rem'`. A
shared source writes the web form; this file is the one place that decides which keys take which
conversion. `../styled/toNativeStyle.ts` calls `convertValues`, `nativeTheme.ts` calls `toLength`, `calc.ts` calls
`readNumber`, and `../style/createStyle.ts` imports `DEFAULT_REM_BASE`.

## The logic

```mermaid
flowchart TD
  v["string value of a key"] --> kl{"key in LENGTH_KEY_SET?"}
  kl -->|"yes"| tl["toLength(value, remBase)"]
  tl --> ok{"number, px or rem?"}
  ok -->|"yes"| num["number; rem times remBase"]
  ok -->|"no, percent or other"| keep["value unchanged"]
  kl -->|"no"| nk{"key in NUMBER_KEYS?"}
  nk -->|"no"| keep
  nk -->|"yes"| rn["readNumber(value)"]
  rn --> nu{"unit is none?"}
  nu -->|"yes"| num2["number"]
  nu -->|"no"| keep
```

`convertValues` visits each key of the style in place and touches string values, and a number `fontWeight`:

```mermaid
flowchart TD
  w["fontWeight is a number"] --> r["round to the nearest hundred"]
  r --> c["hold between 100 and 900"]
  c --> n["a number the platform has"]
```

A string `fontWeight` (`'700'`, `'bold'`) is never converted: its text is meaningful.

## The data

`readNumber` returns `{ value, unit }` with unit `''`, `'px'`, `'rem'` or `'%'` (lowercased), or `undefined`.
The pattern is `^(-?(?:\d+(?:\.\d*)?|\.\d+))(px|rem|%)?$` after the text is trimmed, so `'3.'` and `'.5'` read
and `'3..5'` does not.

## What it guarantees

- `convertValues` changes values in place and only the strings, and a number `fontWeight`; other numbers and
  objects are left alone.
- A number `fontWeight` that is not a multiple of 100 between 100 and 900 is rounded to the nearest hundred and
  held in that range (`450` becomes `500`, `1000` becomes `900`, `50` becomes `100`); it stays a number, which
  React Native's `Text` turns into the string it takes (#202). A valid weight (`700`) is unchanged.
- A percentage under a length key stays a string (`toLength` returns `undefined` for `%`).
- A string with no unit under a `NUMBER_KEYS` key becomes a number; one with a unit stays a string.
- The reader does not backtrack on long digit runs (the pattern has no overlapping groups; `calc.test.ts`
  checks a 200000-character input in linear time).
- It touches no platform global.

## Decisions

- Two lists, not one: lengths accept `px` and `rem`, plain numbers accept no unit. The comment above
  `LENGTH_KEYS` says the lists are the keys of the platform styles that take any number, apart from colors,
  and that type tests check them against the platform types.
- The six logical border widths that the animation library 4.9 animates (`borderBlockWidth` and
  `borderInlineWidth`, each also with `Start` and `End`) are lengths too, though the platform types (0.89)
  do not have them: a step hands them to the driver, which takes a number. They are a list of their own, so
  that the type test still says `LENGTH_KEYS` is exactly what the types have, and fails once they have these.
- `rem` is `remBase` times the number, with `remBase` set by the app (default 16, `DEFAULT_REM_BASE`).

## Limits

- `em`, viewport units and the other CSS units are not converted here; `../window/warnStyle.ts` warns about them.
- Only keys in `LENGTH_KEY_SET` and `NUMBER_KEYS` are converted; a custom key with `'8px'` stays a string.
