# ThemeValue.tsx

## What it does

`createThemeValue(holder, convert, ThemeContext?)` makes the contexts of one style on React Native and returns
`{ ThemeContext, ThemeValueProvider, useTheme, useCondition }`. The theme context holds the real theme as
React Native takes it (lengths as numbers); a second, private context holds the `NativeCondition` that
`when()` and `whenScheme()` keys are matched against.

## Why it exists

A provider must merge its theme over the one above and also tell styles which theme object and scheme are
nearest. Two things make this fiddly: the theme is converted to native values (`convert`), and a provider
and a function theme must work on the original, unconverted theme so that one source behaves the same on
both platforms. This file keeps the two apart with a pair of weak maps. `../style/createStyle.ts` calls it and wraps
`ThemeValueProvider` as `ThemeProvider`; `../style/createStyle.ts` passes the context in (the default style creates it
early so it can be exported).

## The logic

```mermaid
flowchart TD
  render["ThemeValueProvider renders"] --> above{"theme context above?"}
  above -->|"no"| base["outer = holder.baseTheme"]
  above -->|"yes"| orig["outer = original of the native theme above, else the value itself"]
  base --> given["given = resolveThemeInput(theme, outer or empty theme, guardTheme): a function gets the theme above guarded in development"]
  orig --> given
  given --> merged["mergeTheme(outer, given)"]
  merged --> conv["toNative: convert once per theme object"]
  conv --> ctx["ThemeContext value"]
  given --> cond["condition = given theme + scheme"]
  scheme["colorScheme prop"] --> pick{"light or dark?"}
  pick -->|"yes"| cond
  pick -->|"no"| outerScheme["scheme of the condition above"] --> cond
  cond --> cc["ConditionContext value"]
```

Both hooks read their context with `use`, so a styled component may call them only in the renders whose
`style` needs them.

`useTheme` returns the context value, or `toNative` of the base theme (or an empty theme) with no provider.
`useCondition` returns the context value, or `{ theme: holder.baseTheme, colorScheme: undefined }`. The
condition also holds `name`, the name of the nearest set (`name ?? outerSet?.name`: a provider with no `themes`
keeps the one above), for `when(name)`; the resolved styles of `../styled/styled.ts` are cached by it too.

## The data

- `ThemeHolder<T>` is `{ baseTheme: T | undefined }`: the base theme given by the app (`createStyle(theme)`,
  `configure({ theme })`), never set by a provider. It is the one holder type of the binding: `../style/createStyle.ts`
  and `../style/defaultStyle.ts` import it from here.
- `nativeByTheme` (theme -> native theme) and `themeByNative` (native -> original), both `WeakMap`s.
- The condition's `theme` is `given`, the theme as this provider was given it, not the merged one.

## What it guarantees

- A theme object is converted once; the same object always gives the same native object.
- The original of a native theme is recovered through `themeByNative`; a value an app put into the context
  itself is taken as it is.
- `useMemo` keeps `value` and `condition` stable while `theme`, the outer theme and the scheme are unchanged.
- The provider renders no host element, only two context providers.
- `'use client'` is the first line, and nothing runs at module top level.

## Decisions

- A provider merges the original theme and converts the result, instead of merging native themes. The
  comment on `createThemeValue` gives the reason: one source must do the same on both platforms (for a
  function theme, `theme` receives the theme as given).
- `light dark` and no scheme keep the scheme above (`readSchemeName` returns `undefined`).

## Limits

- The base theme of the holder is read at each render, not watched: a holder whose `baseTheme` changed
  after a render would not render anything again. The binding never changes it then (`configure` throws
  once the default style was used, and `createStyle` fills its holder once).

## Themes (a set)

With `themes` the provider shows one name and no attribute exists. The name is, in order: its `theme` prop (a
name, which controls it); the name its switch holds (`useSwitchName`: the page's switch for the outermost
provider, its own for one with a `switchKey`); for a follower (no switch), the name of the provider above if it
has it; else its default (a follower given none takes the one of the provider above, `inheritedDefault` of `readThemeSet`; for `'system'` the name that the platform's color scheme picks, so it follows the
platform while nothing is chosen under that default, or while `'system'` is chosen under any default, and renders again when the scheme changes: `readFixedName` is undefined
then, and `useDeviceScheme` listens only then). The theme of that name is merged over the theme above
(over that name's theme above, for a provider with a switch, so it never mixes with the page) and the condition's
color scheme is that name's. `SetContext` holds the set and the name shown; it is internal, and a follower
inside a panel reads the panel's name from it.

Because a style reads the theme through context here, a change of name renders again what reads the theme;
there is no CSS variable that changes alone, as on the web.

```mermaid
flowchart TD
  props["props with themes"] --> ctl{"theme is a name?"}
  ctl -->|yes| name["that name"]
  ctl -->|no| sw{"outermost, or has a switchKey?"}
  sw -->|yes| store{"store holds a name of the set?"}
  store -->|yes| name
  store -->|no| dflt["default, or for system the platform's choice, listened to while it decides"]
  sw -->|no| above{"name above is one of the names?"}
  above -->|yes| name
  above -->|no| dflt
```
