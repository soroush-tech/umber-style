# platform.ts

## What it does

Re-exports six objects of the `react-native` package under the names `platformAccessibility`,
`platformAppearance`, `platformDimensions`, `platformPressable`, `platformStyleSheet` and `platformView`, and
`platformText` and `platformInput` (`Text` and `TextInput`, read from the namespace).

It also has `readPlatformElements()`, the list of the built-in components of the platform but the deprecated `SafeAreaView`, whose getter warns (the set that
`@umber-style/is-prop-valid/react-native` covers: `View`, `Text`, `Pressable`, `Image`, `ScrollView`, ...). It
imports them from `react-native` and reads them only when called, so that a module that imports this one does
not load them: `../styled/flatStyled.ts` calls it the first time a component is given `as`, to tell whether the
component `as` would replace is built in.

## Why it exists

The binding reads the platform in one place, so a test can stand in for it by resolving `react-native` to a
stand-in (the comment at the top of the file says so). Every other module imports these names, never
`react-native` itself, for values: `../state/conditions.ts`, `../window/windowState.ts`, `../styled/styled.ts`, `../styled/Direction.ts`, `../style/createStyle.ts` and
`../style/defaultStyle.ts`. `../types.ts` imports the type of `platformStyleSheet`. `nativeStyle.ts` imports only
types from `react-native`.

## The logic

```mermaid
flowchart LR
  rn["react-native"] --> a["AccessibilityInfo"]
  rn --> b["Appearance"]
  rn --> c["Dimensions"]
  rn --> d["StyleSheet"]
  rn --> e["Pressable"]
  rn --> v["View"]
  v --> pv["platformView"]
  e --> pe["platformPressable"]
  a --> pa["platformAccessibility"]
  b --> pb["platformAppearance"]
  c --> pc["platformDimensions"]
  d --> pd["platformStyleSheet"]
```

## What it guarantees

- It holds no logic and no state; it only renames, and lists the built-in components when asked.
- It is the one value import of `react-native` in `src`, apart from the type imports in `nativeStyle.ts`.

## Decisions

- `platformText` is read only to compare, from the namespace so that a stand-in with no `Text` gives `undefined`: `../styled/styled.ts` makes a component whose base is this object read the text scope (`../styled/textScope.md`).
- `platformInput` (`TextInput`) is read only to compare, as `platformText` is: the platform mirrors the `textAlign` of every other component, which `../styled/styled.ts` tells the plugins.
- `platformPressable` is read only to compare: `../styled/styled.ts` gives a function `style` to a component that is
  this object (the platform's memoized `Pressable`), and to no other.
- The `platform` prefix keeps these names apart from the engine's own `StyleSheet`, which spreads
  `platformStyleSheet` and replaces `create`.
