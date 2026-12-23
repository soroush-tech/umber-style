# sharedTheme.ts

## What it does

Types only. `SharedTheme<T, K>` is the theme `T` as a shared style function reads it: under the length keys `K`
(default `SharedLengthThemeKey`: `space`, `sizes`, `radii`, `fontSizes`, `borderWidths`) every step of the scale
is a `number`, the rest of the theme is `T`. `SharedLength<V>` maps the scale under one key, `SharedLengthStep<V>`
one step of it. It has no run-time code.

## Why it exists

A shared style runs on the web and on React Native. The native binding converts the length strings of a theme
to numbers before it hands the theme to a style function, so `theme.borderWidths.thin` is `1` there, and the
number-only native keys (`borderWidth`, `fontSize`, `lineHeight`, `letterSpacing`, `outlineWidth`) take it. A
shared style function that was given the raw `T` saw `'1px'`, and those keys rejected it (#195). The type of
the theme a shared function gets is therefore the native one. `@umber-style/react-native` keeps its names
`NativeTheme` and `NativeLength` as aliases of these two (with the default keys), so there is one definition.

## The logic

```mermaid
flowchart TD
  t["T, K"] --> unit["SharedUnitValue: a SharedMs or SharedS is a number, a SharedTurn or SharedDeg is a SharedDeg; a SharedPx, `${number}px` or `${number}rem` is a SharedLengthNumber; a SharedEm or `${number}em` is a SharedEm; any other string, a function and a constructor are kept; at any depth"]
  unit --> key{"key is in K?"}
  key -->|"no"| same["the value as the unit pass leaves it"]
  key -->|"yes"| shape{"scale: array, function, constructor or object?"}
  shape -->|"function or constructor"| keep["kept"]
  shape -->|"array or object"| step["each item or member is a step"]
  shape -->|"a step itself"| step
  step --> kind{"the step"}
  kind -->|"`${number}em`: a SharedEm"| keep
  kind -->|"wide string"| num["number"]
  kind -->|"literal `${number}px`, `${number}rem`, `${number}`"| num
  kind -->|"number"| num
  kind -->|"other literal ('auto', '50%'), function, object"| keep
```

## What it guarantees

- Mapping is by value too (#222): what `px()`, `rem()` and `ms()` write (`SharedPx`, `SharedRem`, `SharedMs`,
  and a literal `'<number>px'` or `'<number>rem'`, which React Native converts under any key) is a `number`
  wherever it is, in an array or object at any depth, with no key list. `SharedUnitValue<V>` is that pass. A
  literal `'<number>ms'` is not mapped: React Native does not convert it (only `ms()` does). `K` still works
  on top of it. The runtime `lengthKeys` option goes in 1.0; the type parameter `K` stays, given explicitly
  (`SharedTheme<T, 'space' | 'sizes'>`, `createStyle<T, 'space' | 'sizes'>(theme)`), with its default (#234).
- `s()` (#281) is mapped like `ms()`: `SharedS` is a `number`, the milliseconds that React Native holds. `turn()` is mapped to `SharedDeg`, the `'90deg'` text that React Native holds (it has no turns); `SharedDeg` is left as it is, as it is the same text on both platforms.
- `em()` (#282) is kept: `SharedEm` is a string with a mark, which the pass must not enter as an object (a
  mapped type over it is no longer text), so strings are left before objects are walked. On React Native the
  value is the text, so `theme.x * 2` is a type error.
- Em text is `SharedEm` too (#291): a literal `'<number>em'` or a template `${number}em` in a theme, under any
  key and at any depth, since React Native reads it against a font size as it reads `em()` (#283). A strict
  shared style takes it wherever it takes `em()`. The literal is not kept: `'-0.05em'` is typed `SharedEm`. A
  plain `string` stays a `string`.
- A function and a constructor are never entered (#294): a class, a component, an `ElementType` in a theme keep
  their types, under the length keys too. A mapped type over a constructor drops its construct signature and
  leaves `{}`, so the mapped theme was no longer assignable to `T`. With that, `ReactNode`, `ReactElement` and
  `JSX.Element` come out as they were.
- A px or rem value outside the length keys is a `SharedLengthNumber` (#215), `number & { mark }`: a number
  wherever a number is taken, and what a strict shared `lineHeight` accepts from a theme (`lineHeights: { body:
  px(20) }`), where a plain `number` is an error. Under `K` a step is a plain `number` as before, and a
  duration from `ms()` is one too. So `SharedTheme<T>` equals `NativeTheme<T>` but for this mark.
- Mapping is by key (#195, 2026-12-18): a design system's theme is not literal (an interface with steps typed
  `string`), and its length steps are numbers under `K` all the same, as the binding converts them.
- A literal that is no length (`'auto'`, `'50%'`) stays, so the type stays honest where the binding leaves it.
- A step that is an object is not entered: `sizes.md = { paddingTop: 2 }` keeps its type, its fields name steps
  of other scales. Only the scale's own items or members are steps (no recursion).
- A key outside `K` keeps its type, `letterSpacings` included unless the style names it.
- `SharedTheme<T>` is exactly `NativeTheme<T>` of `@umber-style/react-native` (a type test compares them).

## Decisions

- One definition here, next to the shared style types, and the binding aliases it. Rejected: a second copy in
  `umber-style` (the two would drift), and `ThemeRefs` (the number-only keys reject a reference).
- `K extends PropertyKey`, not `keyof T`: the default key list is not `keyof T` for a generic `T`, and a key
  that `T` lacks maps nothing.
- No special case for React elements (#294). An element is a plain object and the React Native binding walks it
  like one, so a length text in its declared props is mapped, as it is converted at run time. The core also
  names no framework's types.
- A key parameter, not a mergeable interface of length keys (a global declaration): each style keeps its keys
  local, and two libraries cannot disagree.
- `useTheme`, `withTheme`, `ThemeContext`, `keyframes` and `Global` keep the raw `T`: only the theme of a style
  function is the shared one.

## Limits

- A keyword step typed as a plain `string` (`auto: string` whose value is `'auto'`) maps to `number` under the keys, while the
  binding keeps the keyword at run time: the type cannot tell it from a length. Type it as its literal.
- The default entry's `styled` and `StyleSheet` are typed with the default keys; a library with other keys casts them once,
  or writes its lengths with `px()`, which maps by value and needs no keys (#222; the registry of the first draft was dropped).
- The by-value pass walks the whole theme type, so a very deep theme costs more instantiations: `pnpm typecheck` reports
  the type cost of the design system.
- On the web the value is still a string (or a `var()` reference): `theme.space[1] * 2` compiles and is `NaN`
  there. Use `multiply` and the other helpers, which take a token on both platforms.
- The type trusts the keys it is given: nothing checks that they are the `lengthKeys` the style was
  configured with at run time.
