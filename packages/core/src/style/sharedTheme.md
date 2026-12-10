# sharedTheme.ts

## What it does

Types only. `SharedTheme<T>` is the theme `T` as a shared style function reads it: under the default length
keys (`space`, `sizes`, `radii`, `fontSizes`, `borderWidths`) a length string type becomes `number`, the rest
of the theme is `T`. `SharedLength<V>` is the mapping of one value under such a key. It has no run-time code.

## Why it exists

A shared style runs on the web and on React Native. The native binding converts the length strings of a theme
to numbers before it hands the theme to a style function, so `theme.borderWidths.thin` is `1` there, and the
number-only native keys (`borderWidth`, `fontSize`, `lineHeight`, `letterSpacing`, `outlineWidth`) take it. A
shared style function that was given the raw `T` saw `'1px'`, and those keys rejected it (#195). The type of
the theme a shared function gets is therefore the native one. `@umber-style/react-native` keeps its names
`NativeTheme` and `NativeLength` as aliases of these two, so there is one definition.

## The logic

```mermaid
flowchart TD
  t["T"] --> key{"key is a default length key?"}
  key -->|"no"| same["T[K] as it is"]
  key -->|"yes"| len["SharedLength of T[K]"]
  len --> lit{"`${number}px`, `${number}rem` or `${number}`?"}
  lit -->|"yes"| num["number"]
  lit -->|"no"| str{"a string?"}
  str -->|"wide string"| both["string | number"]
  str -->|"other literal ('50%', 'auto')"| keep["kept"]
  str -->|"no"| fn{"function?"}
  fn -->|"yes"| keep
  fn -->|"object or array"| walk["each member mapped"]
  fn -->|"other"| keep
```

## What it guarantees

- A token typed as a length literal is `number`, so `borderWidth: theme.borderWidths.thin` compiles.
- A token typed as a wide `string` stays `string | number`: the type stays honest, because it may be `'50%'`.
- It is exactly `NativeTheme<T>` of `@umber-style/react-native` (a type test compares them).

## Decisions

- One definition here, next to the shared style types, and the binding aliases it. Rejected: a second copy in
  `umber-style` (the two would drift), and `ThemeRefs` (the number-only keys reject a reference).
- The key list is the default of the web's `lengthKeys`. An app that passes other `lengthKeys` to `configure`
  is converted at run time for those keys, and the type does not follow.
- `useTheme`, `withTheme`, `ThemeContext`, `keyframes` and `Global` keep the raw `T`: only the theme of a style
  function is the shared one.

## Limits

- On the web the value is still a string (or a `var()` reference): `theme.space[1] * 2` compiles and is `NaN`
  there. Use `multiply` and the other helpers, which take a token on both platforms.
