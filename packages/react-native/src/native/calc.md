# calc.ts

## What it does

`rem`, `px` and `ms` are in `unitValues.ts` now (#222); this file exports the checks they share (`assertFinite`, `tidy`, `readRemBase`).

`multiply`, `divide`, `add`, `subtract` and `negate` do arithmetic on style values and return a number, or a
string in a unit it keeps (`'50%'`, `'1.5em'`, `'90deg'`). An operand is a number, a numeric string (`'8'`,
`'8px'`), a percentage, or text in `em` or `deg` (what `em()`, `deg()` and `turn()` write, #282).

## Why it exists

React Native has no `calc()` (`../window/warnStyle.ts` warns about one and says "Use add, subtract, multiply and
divide, which return numbers"), so on this platform the helpers compute the result at once. A source that writes
`multiply(theme.space[2], 2)` then runs on both platforms. `index.ts` re-exports the file with
`export * from './calc'`. It reads strings with `readNumber` of `units.ts`.

## The logic

```mermaid
flowchart TD
  invoked["helper called with operands"] --> kind{"scale or sum?"}
  kind -->|"multiply, divide, negate"| s1["read the operand"]
  kind -->|"add, subtract"| t1["read every operand"]
  s1 --> bad{"readable?"}
  t1 --> bad
  bad -->|"no: not a number, calc, var, shorthand, another unit"| err["TypeError naming helper and value"]
  bad -->|"yes (rem: number times remBase of configure, else 16)"| fac{"scale: factor finite, divisor not 0?"}
  fac -->|"no"| rng["TypeError or RangeError"]
  fac -->|"yes"| scale["value times or over factor"]
  bad -->|"yes, sum"| mix{"two units, the other not a number 0?"}
  mix -->|"yes"| err
  mix -->|"no"| total["signed total"]
  scale --> unit{"a unit that is kept: %, em, deg?"}
  total --> unit
  unit -->|"yes"| outp["tidy value + unit"]
  unit -->|"no"| outn["tidy number"]
```

`negate` is `scale(value, -1)`. `tidy` rounds to six decimals and adds `0` so that `-0` becomes `0`.

## The data

An `Operand` is `string | number`; a `Percent` is `` `${number}%` ``. Inside, `read` returns `{ value, unit }`,
the unit `''`, `'%'`, `'em'` or `'deg'`, and a sum is a list of `{ operand, sign }` terms. From the tests:
`multiply(0.1, 3)` is `0.3`, `multiply('50%', 2)` is `'100%'`, `multiply(em(-0.05), 2)` is `'-0.1em'`,
`add(deg(45), turn(0.25))` is `'135deg'`.

## What it guarantees

- A number in gives a number out; a percentage, `em` or `deg` in gives the same unit out; the overloads say so
  in types.
- Float noise is rounded off (`0.1 * 3` is `0.3`), and the result is never `-0`.
- A number `0` mixes with every unit in a sum; any other mix throws a `TypeError`. For a mix with `em` or
  `deg` in it the message names the operands and says to convert one side first.
- A `rem` operand is computed: its number times the `remBase` of `configure`, else 16 (`calc.test.ts`: "computes
  rem ..."). It counts as a number, so it mixes with `px` and plain numbers.
- A non-finite number throws a `RangeError`, a non-number a `TypeError`, a divisor of 0 a `RangeError`.
- The error message names the helper and the value.

## Decisions

- Computing at once instead of building an expression is the platform's constraint (no `calc()`).
- `em` is computed on its number and stays text: `multiply` needs no font size, and the length itself is
  resolved where a styled component renders (`em.md`). `turn` needs no case, as `turn()` writes degrees here.
- `rem` is computed here as a style value in `rem` is converted elsewhere. A helper has no style to ask, so
  the base is `remBase` of the program's configuration, read with `readConfigurationOptions` of `core/internal`
  (a plain, hook-free read), else 16: the rule `useMediaQuery` follows. It used to throw; a theme under a length
  key already holds numbers, so only `rem` text outside the length keys, the raw theme or a literal reaches here.
- Strings are read with the same reader as style values, so `'8'` and `'8px'` agree with `units.ts`; `em` and
  `deg` have their own pattern here, so that style values are converted as before.

## Limits

- No `calc()`, `var()` or multi-value shorthand operand: all throw a `TypeError` (see `calc.test.ts`).
- No unit other than none, `px`, `rem`, `%`, `em` and `deg`.
- `s()` and `ms()` are plain numbers here, so a sum of a duration and a length is not seen.
- The `remBase` of `createStyle(theme, { remBase })` is not seen, only `configure`'s.
