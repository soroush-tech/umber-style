# Tokens

After this page you can do arithmetic on tokens, make a colour at an opacity with a fallback, choose how each token is written, animate a theme switch, and control which variables a theme class declares.

A token is a value of your theme that has a CSS variable: `theme.space[2]` is `var(--umber-space-2)` on the web. The examples use the engine directly (`createEngine`); in a binding the same options go to `createStyle` or `configure`, and the helpers are the same.

## Arithmetic on tokens

On the web a token is a reference string, so JavaScript cannot add to it: `theme.space[2] * 2` is not a number, and the types say so: inside a style function `theme.space[2]` is typed `` `var(--${string})` ``, so the product is a type error (see [Themes](themes.md#what-a-style-function-sees-as-theme)). `multiply`, `divide`, `add`, `subtract` and `negate` return CSS that the browser computes. Two numbers are computed directly.

```ts
import { add, createEngine, multiply, negate } from '@umber-style/core'

const theme = {
  palette: { primary: '#1b5fd1', text: '#1a1a1a' },
  space: [0, 4, 8, 16],
}
const engine = createEngine(theme, { prefix: 'umber' })

const { space } = engine.refs
const className = engine.css({
  padding: multiply(space[1], 2),
  marginLeft: negate(space[2]),
  width: add(space[3], 4),
})
```

The rule is:

```text
.umber-3yq4zs{padding:calc(var(--umber-space-1) * 2);margin-left:calc(var(--umber-space-2) * -1);width:calc(var(--umber-space-3) + 4px);}
```

| Call                                    | Result on the web                                                  |
| --------------------------------------- | ------------------------------------------------------------------ |
| `multiply(8, 2)`                        | `16`                                                               |
| `multiply('var(--umber-space-2)', 2)`   | `'calc(var(--umber-space-2) * 2)'`                                 |
| `multiply('8px', 2)`                    | `'16px'` (a literal length computes)                               |
| `multiply('50%', 2)`                    | `'100%'`                                                           |
| `multiply(x, 1)`, `divide(x, 1)`        | `x`                                                                |
| `multiply(x, 0)`                        | `0` (see [the units that are kept](#arithmetic-that-keeps-a-unit)) |
| `divide('var(--umber-space-2)', 2)`     | `'calc(var(--umber-space-2) / 2)'`                                 |
| `divide(x, 0)`                          | throws a `RangeError`                                              |
| `add(4, 4)`                             | `8`                                                                |
| `add('var(--umber-space-2)', 4)`        | `'calc(var(--umber-space-2) + 4px)'`                               |
| `add('8px', '4px')`                     | `'12px'` (same unit only)                                          |
| `add('8px', '1em')`                     | `'calc(8px + 1em)'`                                                |
| `add('50%', '10%')`                     | `'60%'`                                                            |
| `add('50%', 4)`                         | `'calc(50% + 4px)'`                                                |
| `add(x)`, `add(x, 0)`, `subtract(x, 0)` | `x`                                                                |
| `subtract('var(--umber-space-2)', 4)`   | `'calc(var(--umber-space-2) - 4px)'`                               |
| `negate('var(--umber-space-2)')`        | `'calc(var(--umber-space-2) * -1)'`                                |
| `add(multiply(a, 2), b)`                | `'calc((a * 2) + b)'`                                              |

A number next to a string in `add` and `subtract` is a length in `px`. The second argument of `multiply` and `divide` is always a unitless factor. An operand that is already a `calc(...)` goes in parentheses, so a calc is never nested inside a calc. A factor or a number that is not finite throws a `RangeError`; an operand that is neither a string nor a number throws a `TypeError`. The result is typed `number` when every argument is a number, otherwise `string | number`.

### On React Native

The same names compute real numbers, because a token there is the number itself. They are exported by `@umber-style/react-native` and by `@umber-style/react-hybrid` (which is the one name that works on both platforms).

| Call                          | On the web                     | On React Native                                       |
| ----------------------------- | ------------------------------ | ----------------------------------------------------- |
| `multiply(theme.space[1], 2)` | `'calc(var(--space-1) * 2)'`   | `8` (for a token of 4)                                |
| `negate(theme.space[2])`      | `'calc(var(--space-2) * -1)'`  | `-8`                                                  |
| `divide(theme.space[2], 2)`   | `'calc(var(--space-2) / 2)'`   | `4`                                                   |
| `add(theme.space[2], 4)`      | `'calc(var(--space-2) + 4px)'` | `12`                                                  |
| `subtract(theme.space[2], 4)` | `'calc(var(--space-2) - 4px)'` | `4`                                                   |
| `multiply('8px', 2)`          | `'16px'`                       | `16` (`px` or no unit is a number)                    |
| `multiply('50%', 2)`          | `'100%'`                       | `'100%'`                                              |
| `add('50%', '10%')`           | `'60%'`                        | `'60%'`                                               |
| `add('50%', 4)`               | `'calc(50% + 4px)'`            | throws a `TypeError`                                  |
| `multiply('var(--x)', 2)`     | `'calc(var(--x) * 2)'`         | throws a `TypeError` (names the helper and the value) |
| `add('8px', '1em')`           | `'calc(8px + 1em)'`            | throws a `TypeError`                                  |
| `multiply(x, 1)`, `add(x, 0)` | `x`                            | `x` as a number                                       |
| `divide(x, 0)`                | throws a `RangeError`          | throws a `RangeError`                                 |

On React Native a percentage stays a percentage for `multiply`, `divide` and `negate`, and for `add` and `subtract` when every operand is one. Anything that cannot be computed (a `var(...)` string, mixed units) throws, because a silently wrong value would be worse. The shared types take numbers, percentages and the values of `rem()`, `em()`, `s()`, `deg()` and `turn()`, so a reference string or a length written by hand is a type error in shared code: write those in the `web` part.

In shared code (`@umber-style/react-hybrid`) a token is typed as the number it is on React Native, so the result is typed `number` there too: the `theme` of a style function is `SharedTheme<T>`, with the steps of the length keys (typed `'8px'` or a plain `string`) as numbers ([Typed styles](typed-styles.md#web-and-mobile-umber-stylereact-hybrid)). Plain arithmetic on a token (`theme.space[1] * 2`) compiles there and is `NaN` on the web, where the token is a `var()` reference: use these helpers.

Every binding exports them, Vue's included, and so does `@umber-style/core`.

#### Arithmetic that keeps a unit

`multiply`, `divide` and `negate` of a value of `em()`, `s()`, `deg()` or `turn()` stay in its unit, and `add` and `subtract` sum values of one unit:

| Call                       | On the web                 | On React Native      |
| -------------------------- | -------------------------- | -------------------- |
| `multiply(em(-0.05), 2)`   | `'-0.1em'`                 | `'-0.1em'`           |
| `multiply(deg(45), 2)`     | `'90deg'`                  | `'90deg'`            |
| `multiply(turn(0.25), 2)`  | `'0.5turn'`                | `'180deg'`           |
| `multiply(s(0.2), 2)`      | `'0.4s'`                   | `400`                |
| `add(em(0.1), em(0.2))`    | `'0.3em'`                  | `'0.3em'`            |
| `add(deg(45), turn(0.25))` | `'calc(45deg + 0.25turn)'` | `'135deg'`           |
| `multiply(em(1), 0)`       | `'0em'`                    | `'0em'`              |
| `add(em(1), px(4))`        | `'calc(1em + 4px)'`        | throws a `TypeError` |
| `add(em(1), deg(45))`      | `'calc(1em + 45deg)'`      | throws a `TypeError` |

A factor of 0 keeps `em`, `s`, `deg` and `turn`, because a time with no unit is not valid CSS; for any other value the result is the number `0`. On the web two units make a `calc()`, as for any two units, and the browser rejects one that means nothing (`calc(1em + 45deg)`). On React Native a sum of `em` or degrees with anything else (a number that is not `0` included) throws: convert one side first, so that every operand has one unit. In shared code the types refuse a sum of two units, so it is found before it runs: `add` and `subtract` take values of one unit, `deg()` with `turn()` being one (an angle). An `em` value is text there, so `theme.letterSpacings.tight * 2` is a type error: write `multiply(theme.letterSpacings.tight, 2)`.

#### A theme written for the web

A token on React Native is a number, so a theme written for the web, with its lengths as text, is converted where the provider merges it, once for each theme object (the whole rule is in [Values with CSS units](react-native.md#values-with-css-units)):

- A string that is a whole `'<number>px'` or `'<number>rem'` is a number under any key and at any depth, and one in `rem` is the number times `remBase` (16 unless `createStyle(theme, { remBase })` or `configure({ remBase })` says otherwise). It is what `px()` and `rem()` write on the web ([Units in a theme](#units-in-a-theme-px-rem-and-ms)).
- Under the length keys of the theme, `space`, `sizes`, `radii`, `fontSizes` and `borderWidths`, or the `lengthKeys` option (deprecated, removed in 1.0; a list replaces the default), a string with no unit is that number too.
- A percentage, `auto`, a function and a value that is not a string stay as they are, and so does every other string: the palette, a unitless `lineHeights`. `breakpoints` with its helpers are kept, and a breakpoint written `'640px'` becomes `640`, which a media query reads as pixels.
- Converting the theme warns about nothing. A value that stays a string is checked when a style uses it, in development: the viewport units, `calc()` and `currentColor` warn under any key, `em` under a key that takes no length ([`em`](react-native.md#em) under one that does is read by the component), and a length in `px` or `rem` under a key that takes a plain number (`opacity`, `zIndex`, `flex`) warns too.

From `packages/react-native/src/native/nativeTheme.test.ts`:

```ts
// the theme as it was written
{
  space: ['0px', '4px', '8px', '0', '-2px', '1.5px', '.5rem'],
  sizes: { icon: { small: '16px', large: '2rem' }, full: '100%', fit: 'auto' },
  radii: { sm: '2px', md: 4 },
  fontSizes: ['12px', '1rem'],
  borderWidths: { thin: '1px' },
}
// what useTheme() and a style function read
{
  space: [0, 4, 8, 0, -2, 1.5, 8],
  sizes: { icon: { small: 16, large: 32 }, full: '100%', fit: 'auto' },
  radii: { sm: 2, md: 4 },
  fontSizes: [12, 16],
  borderWidths: { thin: 1 },
}
```

With `createStyle(theme, { remBase: 10 })`, a `fontSizes.body` of `'1rem'` reads `10`, and a style `{ padding: '2rem' }` is `{ padding: 20 }` (`packages/react-native/src/style/createStyle.test.tsx`). A style `{ opacity: '0.5em' }` is passed as it is, with this warning in development (`packages/react-native/src/window/warnStyle.test.ts`):

```text
@umber-style/react-native: "opacity: 0.5em" is in em, which React Native reads only where it takes a length; it is passed as it is.
```

### String forms of token maths

Code written for real values often builds strings from tokens. With a token the text is a reference, and three such forms are not valid CSS (but see the contrived case in [Limits](#limits)): the browser drops the declaration. `hasValueRepair: true` (an option of the engine and of the cache, default `false`) rewrites them in each value:

| Written                                      | The text the engine sees | Written out as                                                                                                                                              |
| -------------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `` `${color}1F` `` (two hex digits of alpha) | `var(--x)1F`             | what `alpha(color, 0x1F / 255)` writes: `color-mix(in srgb, var(--x) 12.16%, transparent)`. `ff` gives `var(--x)` and `00` gives `transparent`              |
| `` `-${space}` ``                            | `-var(--x)`              | what `negate(space)` writes: `calc(var(--x) * -1)`                                                                                                          |
| `` `${duration}ms` ``, `` `${duration}s` ``  | `var(--x)ms`             | `calc(var(--x) * 1ms)`, `calc(var(--x) * 1s)` when `--x` holds a plain number; `var(--x)` when it holds that unit                                           |
| `` `${space[1]}px` ``, `` `${size}rem` ``    | `var(--x)px`             | `var(--x)` when `--x` is declared in that unit (a number under a `lengthKeys` key is declared in `px`); `calc(var(--x) * 1px)` when it holds a plain number |

```ts
const theme = {
  palette: { primary: '#1b5fd1', text: '#1a1a1a' },
  space: [0, 4, 8, 16],
  transitions: { duration: { short: 150 } },
}
const engine = createEngine(theme, { prefix: 'umber', hasValueRepair: true })

const { palette, space, transitions } = engine.refs
const className = engine.css({
  background: `${palette.primary}1F`,
  border: `1px solid ${palette.primary}80`,
  marginLeft: `-${space[2]}`,
  transition: `opacity ${transitions.duration.short}ms`,
})
```

```text
.umber-jsrgfl{background:color-mix(in srgb, var(--umber-palette-primary) 12.16%, transparent);border:1px solid color-mix(in srgb, var(--umber-palette-primary) 50.2%, transparent);margin-left:calc(var(--umber-space-2) * -1);transition:opacity calc(var(--umber-transitions-duration-short) * 1ms);}
```

- A form is rewritten in a value alone and inside a longer value, as many times as it is there, and in each item of a fallback list. A reference with a fallback (`var(--x, 8px)`) is one reference, and the forms inside its fallback are rewritten too. Global rules and the steps of `keyframes` are rewritten as a class is.
- What is left alone: a reference followed by a space, a comma, `)`, `/` or the end of the value; two hex digits or a unit followed by another letter, digit, `-` or `_` (`var(--x)1Fa`, `var(--x)sec`); a minus that is not at the start of the value or after a space, a comma or `(` (`calc(1px - var(--x))` has a space after it); a custom property (a key that starts with `--`), which takes any text; an `alpha()` result, which is valid already.
- A unit after a reference is read against the declared value of the token, the value of the base theme (`--x:4px`, `--x:150`), or the fallback of a reference whose token is not known (`var(--gap, 8px)px`). The same unit gives the reference alone, a plain number gives `calc(var(--x) * 1<unit>)`, and a value with another unit (`1.5rem` before `px`), a value that is not a number (`auto`), or a token with no known value is left as it is, which the browser drops: with the development checks of the cache it is warned about once, with the rule and the declaration. A time unit after a reference whose value is not known keeps the `calc()` it had before. The units: `ms`, `s`, `px`, `rem`, `em`, `%`, `vh`, `vw`, `vmin`, `vmax`, `svh`, `lvh`, `dvh`, `svw`, `lvw`, `dvw`, `ch`, `ex`, `lh`, `rlh`, `cm`, `mm`, `in`, `pt`, `pc`, `deg`, `grad`, `rad`, `turn`: each one a `calc()` can multiply a number by, none of them two hex digits. `fr` is not among them: a `calc()` cannot hold it.
- Without the option nothing is rewritten, and a value costs nothing more. With it, a value that holds no `var(` costs one check.
- The option is part of the stamp of options that a server page carries (`v=1`). It is written only when the option is on, so the stamp of a page without it is the text it was before.

A theme whose themes declare one token in two units (`4px` in one, `0.25rem` in another) is read in the unit of the base theme. The unit tests are in `packages/core/src/style/serialize.repair.test.ts` and `packages/core/src/engine/createEngine.repair.test.ts`; `packages/core/src/engine/valueRepair.browser.test.ts` checks in Chromium that `var(--x)px` of a `4px` token computes to `4px`, `var(--x)rem` of a `1.25rem` token to `20px`, and a plain `3` with `px` to `3px`.

Arithmetic in JavaScript cannot be repaired: `theme.space[2] * 2` and `parseFloat(theme.space[2])` run before the engine sees anything, and a reference is not a number. On the web, in React and Vue, the compiler catches it where the theme is typed as references. Use one of the three routes: the helpers above (`multiply(space[2], 2)`), `useTheme()` where JavaScript needs the real value (see [Themes](themes.md)), or a token mode that keeps the real value (`val` or `asIs`, below).

## Units in a theme: `px`, `rem` and `ms`

A value says its unit where it is written, so no list of keys has to say it. `px(4)` is `'4px'` on the web and `4` on React Native, `rem(1.5)` is `'1.5rem'` on the web and `1.5` times the `remBase` on React Native, and `ms(200)` is `'200ms'` on the web and `200` on React Native. `s(0.2)` is `'0.2s'` on the web and `200` (milliseconds, as `ms(200)`) on React Native, `deg(45)` is `'45deg'` on both, and `turn(0.25)` is `'0.25turn'` on the web and `'90deg'` on React Native, which takes angles in degrees. One value gives one value, several give an array in order, for a scale or a responsive value: `space: px(0, 4, 8)` is `['0px', '4px', '8px']` on the web and `[0, 4, 8]` on React Native; `ms(100, 200)` is `['100ms', '200ms']`. Each value is checked: a value that is not a number throws a `TypeError`, and one that is not finite throws a `RangeError`. Every binding exports `px`, `rem`, `ms`, `s`, `deg` and `turn` (`@umber-style/react`, `@umber-style/vue`, `@umber-style/react-native`, `@umber-style/core` and `@umber-style/react-hybrid`).

They work under any key of a theme (`letterSpacings: { tight: px(-0.5) }`, `icon: { size: px(16) }`), at any depth, and in a style: `padding: px(8)`. In shared code the type of what `px()` returns (`SharedPx`) is the one a strict shared style takes for a length, and a `'10px'` written by hand stays an error there. `SharedTheme` types a `px()`, `rem()`, `ms()` or `s()` value as a `number` wherever it is, with no key list, and a `turn()` value as the `deg()` text that React Native holds ([Typed styles](typed-styles.md#web-and-mobile-umber-stylereact-hybrid)).

An angle is for a rotation: `transform: [{ rotate: deg(45) }]` on React Native, and in the text of a `transform` string, where `turn(0.25)` brings its own unit (`0.25turn` on the web, `90deg` on React Native). A token such as `motion: { duration: { slow: s(0.4) }, angle: { tilt: turn(0.05) } }` is a plain CSS variable on the web (`0.4s`, `0.05turn`); registered with `true` it is read as a `<time>` and an `<angle>`.

`em(-0.05)` is the text `'-0.05em'` on both platforms, with its own type, `SharedEm`, which `SharedTheme` keeps, and gives to a token typed `` `${number}em` `` too: the length depends on the font size of the element that uses it, so it is not a number in a theme. On the web the browser reads it where the variable is used (`letterSpacings: { tight: em(-0.05) }`). A shared style takes it wherever it takes a length, and on `fontSize`, `letterSpacing` and `lineHeight`. It takes one value or several, as the others do, and every binding exports it. On React Native a styled component turns it into points against the font size of its element, and a style sheet leaves it out ([`em` on React Native](react-native.md#em)).

`lengthKeys` and `timeKeys` are deprecated and are removed in 1.0. They work as before, with development warnings:

- `lengthKeys` or `timeKeys` is given to `createStyle` or `configure`: "lengthKeys is deprecated and will be removed in 1.0; write lengths with px() and rem()" (for `timeKeys`, "write durations with ms()"). React Native takes `lengthKeys` only, and its `configure` warns when it is given, before any styled component renders, once in total.
- A bare number sits under a default length key or under a time key: "the number 4 at space[1] gets px from lengthKeys, which will be removed in 1.0; write px(4)". A `0` under a length key gets no warning, as it is the same with or without a unit. A string such as `'4px'` gets none either.

In 1.0 a bare number gets `px` on the web where it is used, by the property it is written to (unitless for `lineHeight`, `fontWeight` and the like), and is points on React Native. A CSS file that reads a theme variable needs the value written with `px()`.

## Colours at an opacity: `alpha`

`alpha(color, opacity)` returns the colour at an opacity from 0 to 1. A browser without `color-mix()` would drop the declaration and leave the property unset, so the engine writes two declarations when the result is the whole value of a property: a fallback first, then the `color-mix()` value. A browser that does not know `color-mix()` keeps the first.

```ts
import { alpha } from '@umber-style/core'

const { palette } = engine.refs
const className = engine.css({
  background: alpha(palette.primary, 0.1),
  borderColor: alpha('#1b5fd1', 0.5),
  border: `1px solid ${alpha('#1b5fd1', 0.5)}`,
})
```

```text
.umber-m6w5hf{background:var(--umber-palette-primary);background:color-mix(in srgb, var(--umber-palette-primary) 10%, transparent);border-color:rgba(27, 95, 209, 0.5);border-color:color-mix(in srgb, #1b5fd1 50%, transparent);border:1px solid color-mix(in srgb, #1b5fd1 50%, transparent);}
```

- The fallback of a literal colour the engine can read (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, and `rgb()` or `rgba()` with numbers, in comma or space syntax) is that colour with the opacity applied, as `rgba(r, g, b, a)`. An alpha the colour already has is multiplied: `alpha('rgb(10 20 30 / 50%)', 0.5)` falls back to `rgba(10, 20, 30, 0.25)`. The fallback of anything else (a token reference, a named colour, `hsl()`) is the colour itself at full opacity: a solid colour is better than none.
- An `opacity` outside 0 to 1, or `NaN`, throws a `RangeError`. `1` returns the colour itself and `0` returns `transparent`.
- A value between 0 and 1 is a small frozen object (`AlphaColor`, with `fallback` and `value`), not a string, so that the serializer can tell it from text. As text (`String(x)`, a template literal) it is the `color-mix()` form, so `` `1px solid ${alpha(c, 0.5)}` `` is valid CSS. A fallback is only written when the result is the whole value of a property, or an item of a list. Inside a longer string there is none, as in `border` above. In a custom property (`'--tint': alpha(...)`) there is none either, because a custom property takes any text and a fallback would always win. `1` and `0` give plain strings. The arithmetic helpers throw a `TypeError` for an `AlphaColor`.
- `alpha` knows no engine, so the switch is in the serializer: `hasColorFallbacks: false` (an option of the engine and of the cache, default `true`) writes the `color-mix()` value alone. A cache that is given to the engine keeps its own setting.
- A token that appears only inside `alpha()` is used: it is in both declarations, so the theme class declares it.

```ts
const engine = createEngine(theme, { prefix: 'umber', hasColorFallbacks: false })
```

On React Native, `alpha` follows the same rules, and the result is one colour string, because the platform has no `color-mix()` and no fallback pair. It checks its arguments as the web does (a `TypeError` for a colour that is not a string or an opacity that is not a number, a `RangeError` for an opacity outside 0 to 1 or `NaN`), `1` returns the colour and `0` returns `'transparent'`. Between, a colour that the core can read (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `rgba()` with numbers, with an alpha it already has multiplied) is returned as `rgba(r, g, b, a)`, as in `alpha('#1b5fd1', 0.5)`, which is `'rgba(27, 95, 209, 0.5)'`. Any other colour (a named colour, `hsl()`) is returned as it is: the platform's own value is better than a wrong one.

## Token modes

Each token of the theme is written in one of four modes:

| Mode       | In a rule                   | Declared by a theme class | Value in a style function           | Its type in a style function |
| ---------- | --------------------------- | ------------------------- | ----------------------------------- | ---------------------------- |
| `variable` | `var(--name)`               | yes                       | the reference                       | `` `var(--${string})` ``     |
| `fallback` | `var(--name, <base value>)` | yes                       | the reference, with a fallback      | `` `var(--${string})` ``     |
| `val`      | the real value              | no                        | the real value of the nearest theme | its real type                |
| `asIs`     | never written by the engine | no                        | the real value of the nearest theme | its real type                |

`variable` is the default.

- A `fallback` token works with no theme class on any ancestor, because the fallback is the value of the base theme. A theme class that declares it still overrides it, a nested theme included.
- `val` writes the real value into the rule, so a theme that changes it makes another class. A number is written as the serializer writes any number: `px` for a length property, none for `zIndex`.
- `asIs` is for what is not a CSS value at all: breakpoints, component settings, functions.

`reference`, `inline` and `raw` are the old names of `fallback`, `val` and `asIs`. They still work, give the same output, and are deprecated until 1.0: the types mark them `@deprecated`.

### Modes in the theme

The way to give a mode is to write it in the theme, under the reserved key `$modes`: a plain object of dotted theme paths to mode names. It is data, so it goes wherever the theme goes: through `JSON.stringify`, `structuredClone`, a merge that copies string keys, a design studio, a file, a server that sends its theme to the browser.

```ts
import { createEngine } from '@umber-style/core'

const theme = {
  $modes: { zIndex: 'val', ds: 'asIs', 'ds.inner': 'variable' },
  palette: { primary: '#1b5fd1' },
  zIndex: { modal: 100 },
  ds: { format: (value: number) => `${value}!`, inner: { gap: 4 } },
}

const engine = createEngine(theme, { prefix: 'umber' })
engine.refs.zIndex.modal // 100: written as it is
engine.refs.palette.primary // 'var(--umber-palette-primary)'
engine.refs.ds.inner.gap // 'var(--umber-ds-inner-gap)': the deeper path wins over asIs
```

The engine reads `$modes` from each theme it is given, every time: it keeps nothing between themes. From `packages/core/src/theme/tokens.themeModes.test.ts` and `packages/core/src/engine/createEngine.modes.test.ts`.

- `$modes` is never a token. It is not a variable, not a name, and no walk of the engine reads it as a part of the theme; `useTheme()` gives it back as plain data, under the same key, so a function of your own can read the modes too.
- A path names a key or a part below a key: `'ds.inner'`, `'list.2'` for the third item of a list. `''` is the whole theme. A `*` stands for any one key (`'typography.*.fontSize'`), as in the `modes` option. The old names `reference`, `inline` and `raw` work as the values, and are read as `fallback`, `val` and `asIs`.
- The most specific path wins first: `'ds.inner'` beats `'ds'`. On one path the `$modes` of the theme beat the `modes` option of the engine, which beats `rawKeys`.
- A theme that a provider gives adds its `$modes` to those of the theme above it, path by path, as any other key of a theme is merged, and the most specific path wins. A partial theme with no `$modes` is read with the ones of the base theme.
- In development the engine warns, once for each message, when a `$modes` path names no key of the theme, and when an entry is no mode (`'asis'`): such an entry is ignored.

#### `defineTheme` and the marks

`defineTheme(theme)` of `@umber-style/core` (and of every binding) writes `$modes` for you. It reads the marks `variable()`, `fallback()`, `val()` and `asIs()`, which mark an object of the theme where it is written, and turns each into the dotted path of that object in `$modes`. It gives back a copy of the theme with no mark and no symbol key anywhere, so what it gives back is plain data:

```ts
import { asIs, defineTheme, val, variable } from '@umber-style/core'

const theme = defineTheme({
  palette: { primary: '#1b5fd1' },
  zIndex: val({ modal: 100 }),
  ds: asIs({ format: (value: number) => `${value}!`, inner: variable({ gap: 4 }) }),
})

theme.$modes // { zIndex: 'val', ds: 'asIs', 'ds.inner': 'variable' }
```

From `packages/core/src/theme/defineTheme.test.ts`. A library or an app that adds a part to a theme marks that part, so the mode is where the part is written, and calls `defineTheme` on the whole theme once.

- A `$modes` the author wrote is kept and merged with the marks; on a path both have, the author's entry wins. The theme given is not changed: its marks stay on the objects, so an object that is shared with another theme is not touched.
- A mark adds a brand to the type of the object it marks, and `defineTheme` reads it: the type it gives back has no brand and names each mark under `$modes` (`'ds.inner': 'variable'`), so `ThemeRefs` (the theme of a style function, [Typed styles](typed-styles.md#the-theme-of-a-style-function-themerefs)) reads the mode of a part from `$modes` alone, or from the part around it. To keep a number a number in a style function, mark it `val()` or `asIs()`. A mark over another mark replaces it in the type, as at run time: `val(asIs(x))` is `val`.
- The result keeps the type of the theme, without the brand of its marks, and adds `$modes`: the entries of the marks (and of the `$modes` you wrote, which wins on a path both have) as literal modes, joined with the dotted paths of the theme (to six levels down, an item of a list as `${number}`, no function) to mode names: a path that the theme does not have, and a name that is not a mode, are type errors, in the `$modes` of the theme you give too. A theme from `defineTheme` is assignable to the type it was written with, to a type whose members are all optional and to a type with an index signature; `defineTheme(any)` is `any`. From `packages/core/src/theme/defineTheme.test.ts`. Each member is copied with its descriptor, so a helper that is not enumerable (a function on `breakpoints`), a getter, a prototype and a symbol key of your own stay.
- It throws a `TypeError` for something that is not a plain object, for a `$modes` that is not an object, and for an entry that is no mode name.
- A mark goes on an object or an array. `val(3)` or `asIs('red')` throws a `TypeError` that says to use `$modes`: a single number or string takes its mode from its path.
- A mark in a theme that did not go through `defineTheme` is ignored: nothing happens behind your back, and in development the engine warns, once for each path, `"zIndex" is marked val (...), but the theme did not go through defineTheme, so the mark is ignored. Call defineTheme on the theme, or give the path its mode in $modes.`
- The same theme written by hand, through marks and `defineTheme`, after `JSON.parse(JSON.stringify(...))` and after `structuredClone` gives the same classes and declarations (`packages/core/src/engine/createEngine.modes.test.ts`), and a server sends `$modes` to the browser as a part of its theme: see [What crosses to the browser](server-rendering.md#what-crosses-to-the-browser).

### The `modes` option

The `modes` option gives the mode by dotted theme path for a theme that is not yours to change, or for every theme the app reads. The most specific path wins: a path on a leaf beats one on its parent, which beats the top-level key. `rawKeys` means `asIs` for those top-level keys and still works; an entry in `modes` beats it, and an entry of the theme's own `$modes` beats an entry in `modes` on the same path.

```ts
const theme = {
  palette: { primary: '#1b5fd1', text: '#1a1a1a' },
  space: [0, 4, 8, 16],
  zIndex: { modal: 100 },
  transitions: { duration: { short: '150ms' } },
  breakpoints: ['600px', '900px'],
}

const engine = createEngine(theme, {
  prefix: 'umber',
  modes: {
    zIndex: 'val',
    'transitions.duration': 'variable',
    'palette.primary': 'fallback',
  },
})

const { zIndex, palette, transitions } = engine.refs
const className = engine.css({
  zIndex: zIndex.modal, // 100
  color: palette.primary, // var(--umber-palette-primary, #1b5fd1)
  transitionDuration: transitions.duration.short, // var(--umber-transitions-duration-short)
})
```

The class is `umber-f8wdob`, and its rule is `z-index:100;color:var(--umber-palette-primary, #1b5fd1);transition-duration:var(--umber-transitions-duration-short);`. The arithmetic helpers treat `var(--x, 8px)` as one opaque value, as they do `var(--x)`.

A path can be a pattern in which `*` stands for any one key: `'typography.*.fontSize': 'asIs'` gives the `fontSize` of every variant of `typography` its real value. The longest path still wins; at one length an exact path wins over a pattern, and a pattern with fewer `*` over one with more. From `packages/core/src/theme/tokens.modes.test.ts`:

```ts
const { refs } = createTokens(typeTheme, {
  prefix: 'p',
  modes: { 'typography.*.fontSize': 'asIs', 'typography.body.fontSize': 'variable' },
})
// refs.typography.h1 is { fontSize: '2rem', lineHeight: 'var(--p-typography-h1-line-height)' }
// refs.typography.body.fontSize is 'var(--p-typography-body-font-size)'
```

With the development checks the engine warns, once each, about a path of `modes`, `registered` or `alwaysDeclare` that matches no key of the base theme (a misspelt path does nothing): `[umber] The modes path "palette.primry" matches no key of the theme, so it does nothing: check it against the theme.`

Two more options decide which tokens are lengths and which are real values by default:

| Option       | Type       | Default                                                    | Effect                                                                                                                                                     |
| ------------ | ---------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rawKeys`    | `string[]` | `['breakpoints', 'components']`                            | Deprecated, give the path the mode `asIs` in `$modes`. Top-level keys that stay real values. A list you give replaces the default list                     |
| `lengthKeys` | `string[]` | `['space', 'sizes', 'radii', 'fontSizes', 'borderWidths']` | Deprecated, removed in 1.0: write lengths with `px()`. Top-level keys whose numbers are lengths, declared with `px`. A list you give replaces the default  |
| `timeKeys`   | `string[]` | `['motion.duration']`                                      | Deprecated, removed in 1.0: write durations with `ms()`. Theme paths whose numbers are durations, declared with `ms`. A list you give replaces the default |

### A token used as a key

In a style function a token is a reference, so code written for real values that looks a value up by a token gets `undefined`: `theme.space[theme.layout.margin]` reads `theme.space['var(--umber-layout-margin)']`, and the declaration is lost. With the development checks the theme view a style function gets warns about such a read, once for each message, with the label of the component, the path that was read and the token: `[umber] A style function of "Box" reads theme.space[var(--umber-layout-margin)]: var(--umber-layout-margin) is a token reference, not the value of the token, so the lookup gives undefined. Give "layout.margin" the mode asIs (modes: { 'layout.margin': 'asIs' }, or the same path in the $modes of the theme), or read the real value from useTheme().` The two ways out: an `asIs` (or `val`) mode for that token, by its path or a pattern in `$modes` or in `modes`, so that it is its real value in a style function; or `useTheme()`, which gives the real values, where the lookup happens in a component. A whole branch marked `asIs` (or listed in `rawKeys`) works too, and gives up the variables of every token in it.

For the warning the view is wrapped in a `Proxy` while the checks are on. Without them (in production) a style function gets the view itself: no wrapper is made, and the cost is nothing (`packages/core/src/dev/referenceKeys.test.ts` checks that the theme a style function gets is the very object of `engine.refs`). Only a read of the theme view is watched: a token used as the key of an object of your own (`sizes[theme.typography.h1.fontSize]`) is not seen.

### A token whose value is a CSS-wide keyword

A token in `variable` or `fallback` mode becomes a custom property, and a custom property takes `inherit`, `initial`, `unset`, `revert` and `revert-layer` as itself, not as a value for the property that uses it. `--umber-text-inherit: inherit` would give the variable the value of `--umber-text-inherit` on the parent, which is usually nothing, so `background-color: var(--umber-text-inherit)` would be `transparent`, and only an inherited property such as `color` would seem to work.

So a token whose whole value is one of these keywords, in any letter case and with white space around it or not, is always written as itself, whatever `$modes` or `modes` says: it gets no variable, and a style gets the keyword (mode `val`). A keyword inside a longer value (`inherit 1px`) or another word (`inherited`) is a value like any other. Under `asIs` the token is never written at all.

```ts
const theme = { text: { primary: '#1a1a1a', current: 'inherit' } }

const engine = createEngine(theme, { prefix: 'umber' })
engine.refs.text.current // 'inherit': no variable and no warning
```

With the development checks the engine warns once for each path when `$modes` or `modes` asked `variable` or `fallback` for such a token, since that mode cannot be kept: `[umber] The token "text.current" is the CSS-wide keyword inherit, which a variable takes as itself (--umber-text-current: inherit would make var(--umber-text-current) the value of --umber-text-current on the parent), so it is written as itself and gets no variable: the mode variable or fallback that $modes or modes gave it does nothing. Leave the mode out, or use val.` A token with no mode given, or in `val` or `asIs`, is never warned about. From `packages/core/src/engine/createEngine.keywords.test.ts`; `packages/core/src/engine/tokenKeywords.browser.test.ts` proves in a browser that `color: <token>` inherits the colour of the parent.

## Only the variables in use

A theme class does not declare every token. The engine scans each rule it inserts for `var(--name` (with or without a fallback, nested fallbacks included, in one pass over the text) and keeps the set of used names in the cache. A theme class declares the used names it has a value for, and nothing else.

```ts
engine.css({ color: engine.refs.palette.primary })
const id = engine.themeId(theme)
```

With the defaults, the theme class of `id` is `.umber-theme-1342wv{--umber-palette-primary:#1b5fd1;}`: one variable, not the whole theme. With `hasPruning: false` it declares all of them: `--umber-palette-primary`, `--umber-palette-text`, `--umber-space-0` to `--umber-space-3`, `--umber-z-index-modal` and `--umber-transitions-duration-short`.

- A token whose value refers to another variable (`var(--umber-palette-blue)`, or a value that contains one) makes that variable used too, to any depth.
- The variables of a global rule and of a `@keyframes` rule are used as those of a class are, when the rule is written; on a server they count for every page. See [Animations and global styles](animations-and-global-styles.md).
- `alwaysDeclare` lists theme paths (a top-level key or a dotted path) whose variables are always declared, for code outside the engine that reads them, such as an app stylesheet. A variable that only such code uses must be listed, or it is not declared:

  ```ts
  const engine = createEngine(theme, { prefix: 'umber', alwaysDeclare: ['palette.text'] })
  ```

  After `engine.css({ color: engine.refs.palette.primary })` the theme class is `.umber-theme-1342wv{--umber-palette-primary:#1b5fd1;--umber-palette-text:#1a1a1a;}`. The class name is the same in all three cases.

- `hasPruning: false` (an option of the engine and of the cache) turns pruning off: every theme class declares every token.

  ```ts
  const engine = createEngine(theme, { prefix: 'umber', hasPruning: false })
  ```

- The name of a theme class is the hash of all the declarations of its theme, so it does not change as more variables come into use.
- A theme class that nothing uses yet still exists and writes no rule. With a `colorScheme` it writes the `color-scheme` rule only.

`cache.extract()` and `createStyleTag` give each theme class as one rule with the used tokens. In the browser the rules come in over time: when a rule first uses a variable, one rule declaring the new variables of that insert is appended for each theme class that has them. All of it is in the `<prefix>-theme` layer, so the order in which theme rules arrive does not change what wins between layers. Two theme classes on one element are decided by the order they were written in.

A page that was extracted on the server and hydrated does not repeat a declaration and loses none: the browser reads the theme rules on the page, takes a theme class that the server sent to declare the variables of that rule and no more, and learns the used variables from the rules of the page. Rules that arrive later (streamed content, a route fetched by the framework) are read as they arrive, so a theme class that only the browser made is completed with the variables they use.

In the server components build each `<style href precedence>` is sent before the elements below it render, so a provider cannot know which variables they use. It sends every variable of its theme class (`cache.getFullRules`). Pruning is on in that engine's cache, but only the classic server render and the browser are smaller. See [Server rendering](server-rendering.md).

## Motion tokens

A number under `motion.duration` is a duration in milliseconds, and the variable is declared with the unit, so `var()` of it is a valid `<time>` (a bare `150` is not one). Zero is declared as `0ms`, because CSS needs the unit on a time even for zero. A string is declared as written, so `motion.easing` holds easing strings (the values of `@umber-style/motion`, or any CSS easing) and needs nothing from the engine.

```ts
import { ms } from '@umber-style/core' // or from a binding
import { cubicBezier } from '@umber-style/motion'

const theme = defineTheme({
  motion: {
    duration: { fast: ms(150), none: ms(0) },
    easing: { standard: cubicBezier(0.2, 0, 0, 1) },
  },
})
// the variables, after the prefix of the engine:
//   --motion-duration-fast: 150ms
//   --motion-duration-none: 0ms
//   --motion-easing-standard: cubic-bezier(0.2, 0, 0, 1)
```

`@umber-style/motion` reads these tokens and has easing values to put in `motion.easing`: see [Motion](motion.md#motion-tokens).

A style reads them as any token: `transitionDuration: theme.motion.duration.fast` is `var(--css-motion-duration-fast)` with the default prefix.

`timeKeys` names the paths whose numbers are durations. A path is dotted, and it matches itself and everything under it (`'motion.duration'` covers `motion.duration.fast`, and `'delays'` covers `delays.short`). A list you give replaces the default, and a number elsewhere is declared as it is. `lengthKeys` is unchanged and takes top-level keys.

On React Native a theme is not converted under `timeKeys`: a number duration stays a number, which is what the animated entry reads, in milliseconds.

## Animating tokens

A CSS variable has no type, so the browser cannot interpolate it. Registering a token writes an `@property` rule that gives its variable a type, and then the variable itself can be transitioned. (To animate a component with steps of your own, see `keyframes` in [Animations and global styles](animations-and-global-styles.md): a token in a step is a variable, and a property that uses it is interpolated without registration.)

```ts
import { createCache, createEngine, createMemorySheet } from '@umber-style/core'

const sheet = createMemorySheet()
const engine = createEngine(theme, {
  prefix: 'umber',
  registered: { palette: true, 'space.1': '<length>' },
  cache: createCache({ prefix: 'umber', sheet }),
})
engine.css({ color: engine.refs.palette.primary, padding: engine.refs.space[1] })
```

`sheet.rules` now holds, after the layer statement and the component rule:

```text
@property --umber-palette-primary{syntax:"<color>";inherits:true;initial-value:#1b5fd1;}
@property --umber-space-1{syntax:"<length>";inherits:true;initial-value:4px;}
```

`registered` is keyed by dotted theme path like `modes`: the most specific path wins, and a top-level key such as `palette` covers everything under it. The value is `true`, to infer the syntax from the base theme value, or one of `'<color>'`, `'<length>'`, `'<number>'`, `'<percentage>'`, `'<length-percentage>'`, `'<angle>'`, `'<time>'` and `'*'`. Only `variable` and `fallback` tokens have a variable; the others are skipped. A key that matches no token is ignored.

| Base value                                                    | Inferred syntax |
| ------------------------------------------------------------- | --------------- |
| a number under a length key (`space`, `sizes`, ...), or `8px` | `<length>`      |
| any other number, or a numeric string                         | `<number>`      |
| `50%`                                                         | `<percentage>`  |
| `150ms`, `1s`                                                 | `<time>`        |
| `45deg`, `0.5turn`                                            | `<angle>`       |
| `#hex`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `transparent`   | `<color>`       |
| anything else                                                 | a `TypeError`   |

Named colours (`red`) are not recognized in inference: give `'<color>'` for them. A token that cannot be inferred, a syntax that is not in the list, a value that is not of its syntax, and a value that cannot be an initial value all throw a `TypeError` that names the theme path, when the engine is created. Register such a token as `'*'`, or not at all.

- The initial value is the base theme value, with `px` as a theme class declares it. A non-universal syntax needs an initial value that does not depend on the element, so `var()`, `env()`, `attr()`, `currentcolor`, font-relative units (`em`, `rem`, `ch` and so on) and viewport units are rejected. The universal syntax `*` has no initial value. A reference token registers its base value, not the `var(--x, fallback)` text.
- `inherits` is always `true`. A nested theme sets the variable on its wrapper and everything inside must see it; with `false` a descendant would get the initial value. The cost: every registered variable is an inherited property that the browser treats as typed, and a change to one on a wrapper restyles the subtree like any inherited property. Register the tokens you animate, not the whole theme, on a large page.
- The rule is written once, outside every cascade layer: `@property` is a registry of the document, not a style that cascades, so a layer has nothing to order. It comes after the layer order statement, and its position among the other rules does not matter. In the server components build it is sent in the element of the theme class (every registered variable that theme declares), after the order statement and before the rule.
- With pruning, a registered token that nothing uses has no rule; the first rule that uses it brings it. A classic server render sends its rules in the page, and the browser reads them and writes none again. If `setTheme` gives a base theme with another value, the new rule is appended and, being last, wins.

### What this does for a transition

- `transition: 'background-color 200ms'` on a component whose `background-color` is `var(--x)` animates when a different theme class applies above it and changes `--x`: the computed value of the real property changes. This does not need registration.
- What registration adds is a variable that can be transitioned itself: put `transition: '--umber-palette-primary 200ms'` on the element that a theme class is on, and every descendant sees the interpolated value, also where it is used in a place with no interpolation of its own (inside a gradient, a `calc()`, a shadow).
- A nested theme that gives a registered token a value of another type (`10px` for a `<color>`) is a declaration the browser ignores, so the value of an outer theme shows through.

What the tests do check: the rule text and where it is written. In jsdom, which accepts `@property` and keeps it as a property rule, a registered `<color>` variable is computed (it comes back as `rgb(...)`) and a registered token still resolves inside a nested theme. jsdom runs no transitions; those are checked in Chromium (`packages/core/src/theme/registered.browser.test.ts`): a colour transition on an element that uses the token is half way between both ends after a change of the theme class, the token itself transitions on the element with the class, and without registration the colour jumps.

## Limits

- Transitions on registered tokens were checked in Chromium only.
- The types of a style function (`ThemeRefs`) see the modes that the theme states in its `$modes` (those that `defineTheme` wrote from marks included, to six levels down: a mark deeper than that is in the run time and not in the type), and nothing else: the `modes` option and the deprecated `rawKeys` are not seen, so a token given a mode only there is typed by the mode of its part in the theme. A mode on one item of an array (`'space.1'`) is typed by the mode of the array. A token whose value is a CSS-wide keyword (`inherit`) is typed as a reference, though the engine writes it as it is. A mark inside `breakpoints` or `components`, which are `asIs` by default, is read when `defineTheme` has written it. A bare mark (not through `defineTheme`) is not read by the types, and a bare mark given where a type with an index signature is expected (`Record<string, number>`) is still a type error: give the theme through `defineTheme`. Shared code (`@umber-style/react-hybrid`) keeps the real types, with the length tokens as numbers (`SharedTheme<T>`), and React Native has no such type.
- A token mode is chosen once, when the engine is created. Changing `modes` later is not supported: make another engine.
- The arithmetic helpers do not know a variable's value. `multiply('var(--x)', 2)` is a `calc()` that the browser computes, so it cannot be used where a plain number is needed (a `z-index`, for example).
- On React Native, `alpha` cannot mix: a colour it cannot read as a literal (a named colour, `hsl()`) is returned at full opacity, whatever the opacity is.
- `lengthKeys` and `rawKeys` (deprecated) take top-level keys only. For anything deeper use `$modes` or `modes`.
- `$modes` is read from the top of each theme, as a plain object: a `$modes` key below the top is an ordinary key, and one that is not an object is not read. A path that no key of the theme has does nothing, with a warning in development. A `$modes` added to a theme after the engine read its tokens changes the themes read from then on, not the references that were already made.
- A mark is a symbol key on an object, which `JSON`, `structuredClone` and a merge that copies string keys drop: `defineTheme` turns the marks into `$modes` before they can be lost, and the engine ignores a mark it finds.
- The fingerprint of a page does not hold `$modes`: the server and the browser must read the same themes.
- A token whose value is a CSS-wide keyword is looked at only for the whole value: a keyword inside a longer value (`inherit !important`, a fallback of `var()`) is not looked at.
- `hasValueRepair` reads the text, and for a unit the value of the base theme, not the value the variable has in the page. A reference followed by two digits is valid in one contrived case, when the variable and the digits read as two items of a list (`flex: var(--grow)10`, where `--grow` is `1`, is `flex: 1 10`); the option rewrites it as alpha all the same. Parentheses inside a quoted string of a fallback are counted as any other. A token declared in one unit in the base theme and in another in a theme class is repaired for the base theme's unit; the other theme then gets a value the browser drops. Only the units listed above are read; another one after a reference (`fr`, `x`, `dpi`) is left as it is, with no warning.
- On React Native `s()` and `ms()` are numbers, so the helpers cannot tell a duration from a length: `add(s(1), px(4))` is `1004` there. The shared types refuse it.
- A token that holds `s()` or `ms()` is typed `number` in shared code, so `add(theme.motion.duration.slow, s(0.1))` is a type error there: write both in the theme, or add two numbers.
- `color-mix()` and `@property` need a browser that has them: for the versions see [Browser and platform support](browser-support.md).
