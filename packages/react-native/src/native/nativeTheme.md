# nativeTheme.ts

## What it does

`toNativeTheme(theme, lengthKeys, remBase)` returns the theme as React Native holds it: every string that is a
whole `'<number>px'` or `'<number>rem'` becomes a number, whatever its key and at any depth (what `px()` and
`rem()` of the web write, #222), and under each top-level key in `lengthKeys` (deprecated, removed in 0.19) a
string with no unit becomes one too. The file also exports the default key
list (`DEFAULT_LENGTH_KEYS`) and the names of the types that describe the result (`NativeTheme<T>`, `NativeLength<V>`), which are aliases of `SharedTheme<T>` and `SharedLength<V>` of the core (`packages/core/src/style/sharedTheme.ts`, #195): the style functions of shared code get the same theme, so there is one definition.

## Why it exists

A theme written for the web holds `'8px'` and `'1rem'` under `space`, `sizes` and the like. A native style
needs numbers, and JavaScript that reads `theme.space[2]` needs a number too. Converting the theme once
(rather than every value on every read) gives `useTheme`, style functions and sheet functions real numbers.
`../style/createStyle.ts` calls it (through the `convert` it gives `../theme/ThemeValue.tsx`) and takes the default key list;
`../types.ts` and `../style/defaultStyle.ts` use the `NativeTheme` type; `index.ts` re-exports `NativeLength` and
`NativeTheme`.

## The logic

```mermaid
flowchart TD
  t["theme, lengthKeys, remBase"] --> loop["for each top-level key"]
  loop --> conv["convertLengths(theme[key], is the key in lengthKeys?)"]
  conv --> str{"node is a string?"}
  str -->|"yes"| len["a length key: toLength; any other key: only a whole px or rem string; else the string itself"]
  str -->|"no"| obj{"array or plain object?"}
  obj -->|"no"| same["node as it is"]
  obj -->|"yes"| walk["convert each member"]
  walk --> chg{"any member changed?"}
  chg -->|"yes"| copy["shallow copy with the changes"]
  chg -->|"no"| same
  len --> res["converted node"]
  copy --> res
  same --> res
  res --> diff{"any key changed?"}
  diff -->|"no"| orig["return theme itself"]
  diff -->|"yes"| merge["mergeDeep(theme, changes)"]
```

## The data

`DEFAULT_LENGTH_KEYS` is `['space', 'sizes', 'radii', 'fontSizes', 'borderWidths']`. In the tests, a theme
with `space: ['8px']` gives `native.space` equal to `[8]`, and a `space` array that also has a property
(`small`) keeps it: `Object.assign([0, 4], { small: 4 })`.

## What it guarantees

- A theme with nothing to convert is returned as the same object (`nativeTheme.test.ts` checks `toBe`).
- Unchanged members keep their identity (`breakpoints`, `palette`, functions under a length key).
- Only plain objects and arrays are walked (`isPlainObject` of the core, `packages/core/src/theme/isPlainObject.ts`); a class instance is left alone.
- The input theme is never mutated: a changed node is a copy.
- A string that is not a length (`'50%'`, `'auto'`) stays a string.

## Decisions

- Conversion was keyed by top-level key only (`lengthKeys`); since #222 a value says its unit where it is
  written, so a whole `px` or `rem` string is converted anywhere, and the key list adds only the unitless
  strings of the default keys. A unitless string elsewhere stays: a line height is a factor on the web.
- `breakpoints` are in the by-value rule: a `['640px', '1024px']` becomes numbers, its non-enumerable helper
  (`up`) is kept (`copyWith` copies the descriptors), and a media query written from them (`(min-width: 640)`)
  reads the number as pixels, which a test checks with `readMediaQuery`. Nothing in this binding reads
  `theme.breakpoints` itself.
- A value written with a unit outside the length keys is typed `SharedLengthNumber` (#215), a number marked as a length: it is a number wherever one is taken, and the mark lets a strict shared `lineHeight` tell it from a bare number.
- The types are the core's, under the names of this binding: the hybrid entry gives the `theme` of its style functions the same type, and a type test compares the two. The type `NativeLength` (`SharedLength`) maps by key like the run time: every step of a scale under the default keys that is a `` `${number}px` ``,
  `` `${number}rem` `` or `` `${number}` `` literal, or a plain `string`, becomes `number`; a literal such as `'auto'` and an object step stay.
  `NativeTheme<T>` has the default keys; the hybrid `createStyle` takes the keys of its `lengthKeys` as `SharedTheme<T, K>`, and this binding's `createStyle` does not (reported, #195).

## Limits

- Percentages and `calc()`-like strings under a length key are not converted.
- A string that is not a whole `'<number>px'` or `'<number>rem'` is not converted outside `lengthKeys`
  (`'8'`, `'12pt'`, `'1em'`).
