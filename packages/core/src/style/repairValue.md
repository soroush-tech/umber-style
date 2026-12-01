# repairValue.ts

## What it does

`repairValue(value, context)` rewrites, in the text of a declared value, the string forms of token maths that
are never valid CSS: a reference followed by two hex digits (`var(--x)1F`) as `alpha()` writes it, a minus
before a reference (`-var(--x)`) as `negate()` writes it, and a reference followed by a unit (`var(--x)px`,
`var(--x)ms`) as the bare reference when the token has that unit, a `calc(ref * 1px)` when it is a plain
number, else left as it is and reported. A reference may have a fallback, which is repaired too. Any other
text is kept as it is.

## Why it exists

Token arithmetic written as a string in a style function (`` `${theme.space[2]}px` `` where the token is
`var(--space-2)`) gives text no browser reads. With `hasValueRepair` the engine reads what such a string
meant and writes what it should have been. It is a stage of its own because it is a small scanner (a
reference, its close, what follows) with a table of units, and it runs only with the option.

## The logic

```mermaid
flowchart TD
  start["repairValue(value, context)"] --> find["the next 'var(' in value"]
  find --> none{"found?"}
  none -->|no| rest["the rest of the text as it is"]
  none -->|yes| name{"part of another name, as in xvar(?"}
  name -->|yes| skip["read on after it"]
  name -->|no| close["findClose: the matching parenthesis; none keeps the rest as it is"]
  close --> inner["repairValue of the inside (the fallback)"]
  inner --> suffix["repairSuffix: what follows the reference"]
  suffix --> start2{"starts with a letter, a digit or %?"}
  start2 -->|no| plain["the reference alone"]
  start2 -->|yes| hex{"two hex digits that end there?"}
  hex -->|yes| alpha["alpha(reference, digits / 255)"]
  hex -->|no| unit["readUnit, then repairUnit: the declared value of the token decides"]
  find --> minus{"a lone minus before it?"}
  minus -->|yes| neg["negate(text)"]
```

## The data

`RepairContext`: `readValue` (the declared value of a variable), `report` (told, in a sentence, about a
reference followed by a unit that is left as it is) and `owner` (gives the text a report starts with, called
only when a report is told). `REPAIR_UNITS` is the units, longest first where one starts another: each is a
unit a `calc()` can multiply a number by. A unit must end there (`var(--x)pxa` is left alone), and none is
two hex digits, which are an opacity.

## What it guarantees

- What follows a reference is read only when it starts with a letter, a digit or `%` (`isSuffixStart`): any
  other character ends the reading at once, without a slice or a test for a unit.
- A `var()` without a close parenthesis stops the repair and keeps the rest as it is.
- A unit that goes on (`var(--x)pxa`) or a length unit after a time reference is left alone.

## Decisions

- A time unit with no declared value is written as a `calc()` of the unit: a time is the one case where the
  token is likely a number.
- The reason the unit list `REPAIR_UNITS` is the one it is (for example, why `in` and `pc` are present) is
  not recorded in the code beyond "a unit a `calc()` can multiply a number by".

## Limits

- It reads text, not CSS: a `var(` inside a string is read as a reference.
