# unitValues.ts

## What it does

`px(...values)`, `rem(...values)`, `ms(...values)`, `s(...values)`, `deg(...values)` and `turn(...values)` on React Native: a length, a duration or an angle written where it
is used, as the number the platform takes. `px(4)` is `4`, `rem(1.5)` is `1.5` times the `remBase` of
`configure` (else 16), `ms(200)` is `200`, `s(0.2)` is `200`, `deg(45)` is `'45deg'` and `turn(0.25)` is `'90deg'` (#281), and `em(-0.05)` is the text `'-0.05em'` (#282). One value gives one number, several give an array in order. They
are the native half of the helpers of the same names in the core, which give `'4px'`, `'1.5rem'` and
`'200ms'` on the web (`packages/core/src/style/units.md`), so one theme or one style runs on both platforms.
`rem` used to be in `calc.ts` (#219); it is here with the others (#222).

## Why it exists

A list of keys (`lengthKeys`) used to decide what is a length; a value that says its unit needs none. The
web gets text, React Native gets numbers, and `SharedTheme` of the core types a `px()`, `rem()` or `ms()`
value as a number wherever it is.

## The logic

```mermaid
flowchart TD
  invoked["px / rem / ms (...values)"] --> each["each value"]
  each --> ok{"a finite number?"}
  ok -->|"no"| err["TypeError or RangeError, the helper and the value named"]
  ok -->|"yes"| conv["px, ms: the number; rem: tidy(value * remBase); s: tidy(value * 1000); deg: the value + deg; turn: tidy(value * 360) + deg"]
  conv --> count{"exactly one value?"}
  count -->|"yes"| one["the number"]
  count -->|"no"| many["an array in order"]
  rem1["rem(): the first call keeps its base"] --> late["configure({ remBase }): warnAboutLateRemBase"]
  late --> same{"another base than the one used?"}
  same -->|"yes, development"| warn["one warning: rem() ran with 16 before configure set remBase 20"]
  same -->|"no"| quiet["nothing"]
```

## What it guarantees

- `ms` is the number of milliseconds because that is the unit of the animations of this binding (a number
  `transitionDuration` is milliseconds; `motionText.ts` reads it so).
- `rem()` records the base of its first call in the record of the program's configuration
  (`readConfigurationUse`), which `resetForTests` clears. `configure` compares the `remBase` it sets (16 when
  it gives none) with it, once, in development only: a theme module that runs before `configure` has written
  its lengths in the old base. The first call decides, so a later `rem()` after `configure` does not hide it.

## Decisions

- `em` gives the web's text: no font size is known where it is called, and nothing converts it yet (#283), so it reaches the platform as hand-written `em` text does.
- `deg` and `turn` give text, not a number: a rotation in a `transform` takes `'45deg'`, and the platform takes no turns, so `turn` is written in degrees. `s` is milliseconds for the reason `ms` is.
- The overloads give one value as `number` and two or more as a tuple of numbers; a spread of an array of
  unknown length is `number | number[]`.
- The check is the one of the arithmetic helpers (`assertFinite` of `calc.ts`): a `TypeError` for a
  non-number, a `RangeError` for a non-finite one, for every value.
- The warning lives here, not in `../window/warnStyle.ts`: that folder reads this one, so the reverse would
  be a cycle.

## Limits

- `rem()` reads the `remBase` of `configure`, not the one of a `createStyle(theme, { remBase })`.
- A theme module that calls `rem()` and runs after `configure` is right; one that runs before it and
  `configure` sets another base is warned about, not repaired.
