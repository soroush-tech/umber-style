# noTokenArithmetic.ts

## What it does

`no-token-arithmetic` reports arithmetic on a theme token in a style function: `theme.space[1] * 2`,
`theme.radii.md / 2`, `theme.space[1] - 2`, `theme.space[1] % 2`, `theme.space[1] + 2` and `-theme.space[2]`.
On the web a style function is given the theme as references (`ThemeRefs`: each token is a `var(--...)`
string), so `*`, `/`, `-` and `%` give `NaN` and `+` with a number gives text that is not a length. The
helpers `multiply`, `divide`, `subtract`, `add` and `negate` take a token on both platforms. In
`recommended` and `strict`, and in the oxlint preset.

Each report has a suggestion (not a fix: the meaning of the operands is the author's) that writes the call
and adds the import (`unitHelpers.ts`):

| Written                  | Suggested                      |
| ------------------------ | ------------------------------ |
| `T * n`, `n * T`         | `multiply(T, n)`               |
| `T / n`                  | `divide(T, n)`                 |
| `a - b` (either a token) | `subtract(a, b)`               |
| `T + n`, `n + T`         | `add(T, n)`, `add(n, T)`       |
| `-T`                     | `negate(T)`                    |
| `T % n`                  | none: no helper is a remainder |

No suggestion either where the helper cannot take the operands (`T * T` and `T / T`, `n / T`: the factor and
the divisor are numbers), where the text of a template touches the calculation, and where the name of the helper is another binding of the file.

**In a template** a helper gives a length with its unit, so a unit after the call would break it (#458):

| Written                                                      | Suggested                                        |
| ------------------------------------------------------------ | ------------------------------------------------ |
| `` `${T * n}px` ``                                           | `multiply(T, n)`, in place of the whole template |
| `` `0 ${T * n}` ``                                           | `` `0 ${multiply(T, n)}` ``                      |
| `` `0 ${T * n}px` ``, `` `${T * n}rem` ``, `` `-${T * n}` `` | none: the text that touches it is the author's   |

## Where the theme is

A function is a style function when an UmberStyle call takes it: as an argument (`styled('div')(fn)`,
`styled.div(fn)`, `StyleSheet.create(fn)`, `keyframes(fn)`, `globalStyles(fn)`), in the template of a styled
component, or inside the style object, a list, a choice or a logical expression of such a call
(`styled('div')({ padding: fn })`). The parameter that holds the theme:

- `styled`: the props. `({ theme })`, `({ theme: t })`, `({ theme = x })`, `({ theme: { space } })` give
  the names of the theme; `(props)` gives `props`, whose `theme` member is the theme.
- `StyleSheet.create`, `keyframes`, `globalStyles`: the first parameter is the theme itself, a name, a
  default or a destructuring (`(theme)`, `({ space })`, `({ space, ...rest })`).

An operand is a token when it is a member of one of those names (`theme.space[1]`, `space[1]`,
`props.theme.radii.md`, with a computed key or not). The name is followed by scope, so an inner function
with a `theme` of its own is not the theme.

```mermaid
flowchart TD
  fn["function"] --> taken{"given to an UmberStyle call: styled, StyleSheet.create, keyframes, globalStyles?"}
  taken -->|no| skip["not a style function"]
  taken -->|"styled"| props["theme: the theme of the props, or props.theme"]
  taken -->|"the others"| first["theme: the first parameter"]
  props --> hold["names held, with the call"]
  first --> hold
  hold --> op["binary * / - % +, or unary -"]
  op --> token{"an operand is a member of a held name?"}
  token -->|no| keep["left alone"]
  token -->|yes| kind{"operator"}
  kind -->|"%"| none["report, no suggestion"]
  kind -->|"+ with no number next to it"| keep
  kind -->|else| report["report; suggest helper(args) with its import"]
```

## Decisions

- **`+` is arithmetic only next to a number literal.** `theme.palette.a + 'x'` joins text and is meant;
  `theme.space[1] + 2` is the mistake. Two tokens, or a token and a name, are left alone.
- **`breakpoints`, `components`, the parts of the `realParts` setting and `.length` are not tokens.**
  `breakpoints` and `components` are `asIs` by default and keep their real values on the web
  (`theme.breakpoints.md * 2` is a number), and the length of a list of steps is a number. A theme that
  marks other parts `asIs` or `val` is not read, as the rule has no types: the user lists those top-level
  parts in `settings['umber-style'].realParts` (#272, read by `listedRealParts`), and the rule reports the
  ones not listed. The name is `realParts` and not `asIsParts` because `val` keeps real values too, and the
  docs speak of "the real value" for both. A setting of another shape lists none, as `sources` does.
- **`useTheme()` is not read.** It returns the real theme, numbers included, and is not a style function.
- **The hybrid entry** (`umber-style/react-hybrid`, `SharedTheme`) types a token as a number, so the
  arithmetic compiles there; on the web it is still `NaN`, and the rule reports it, rightly.
- **The call the style function was given to carries the import**, so a suggestion adds the helper to the
  import of the API the function was written for.
- `css()` is not a style call: the plain layer has no theme.
