# sharedStyle.ts

## What it does

Types only. It declares the style that web and mobile share: `SharedKey` (the keys both platforms have),
`SharedProperties` (each key with the values valid on both), `SharedStyleObject` (those keys, the state and scheme
blocks, a `web` part and a `native` part), `SharedStateStyle` (the body of a block), `SharedStateKey` and `SharedSchemeKey`, `SharedStyleValue` and `SharedPercent` (what `useStyleValue` gives a style), and the types
built from the style object: `SharedStyleResult`, `SharedStyleFunction`, `SharedStyleInput`, `SharedAnyStyleInput`,
`SharedSheetStyles`, `SharedSheetInput` and `SharedObjectSheet`. It also declares `NativeStyleTypes`, the
interface that a React Native binding fills with its own style, and the three small types that the shared
declarations of `umber-style` need from that binding and a web app must not have to load it for:
`NativeSheetMark` and `NativeSheetEntry` (a registered native style: `NativeStyle & NativeSheetMark`),
`StateProps` (`pressed`, `hovered`, `focused`) and `AnimatedDriver` (the binding's, else opaque:
`bind(context: never): unknown`).
They are exported through `@umber-style/core/internal`, not the main entry (#278). It has no run-time code.

## Why it exists

These types used to live in `umber-style`, derived from React Native's own types (the keys of both styles, the
intersection of each value). A module that derives from `react-native` cannot be named by a program that does not
have it, and without it the derived types become `any`: `display: 'grid'` at the top level of a shared style
stopped being an error in a web app (#197). Declared here, in the core, a web app without `react-native`
installed has the same checked shared style, and a package that is no binding (a design system's shared style
helpers) can name the types by depending on the core alone. `umber-style/react-hybrid` re-exports the names, so
nothing changes for its users.

## The logic

```mermaid
flowchart TD
  key["SharedKey: the written-out keys of both platforms"] --> props["SharedProperties"]
  web["WebProperties[K] (loose or strict)"] --> props
  len{"length key and isStrict?"} -->|"yes: number, percentage, rem, auto, null"| props
  fw["fontWeight: plus number"] --> props
  lh{"lineHeight and isStrict?"} -->|"yes: px(), rem(), a px or rem theme value"| props
  lh -->|"no: a number besides"| props
  table["SharedNativeValues: what React Native takes for each key, declared"] --> props
  live["SharedStyleValue: get() only"] --> props
  props --> obj["SharedStyleObject"]
  props --> blocks["state and scheme blocks: SharedStateStyle"]
  blocks --> obj
  webpart["web: WebStyleObject"] --> obj
  nt{"NativeStyleTypes has elementStyle, or style?"}
  nt -->|"yes: a binding merged it"| nstyle["native: the platform's style"]
  nt -->|"no"| nany["native: an object with any key"]
  nstyle --> obj
  nany --> obj
  obj --> fn["SharedStyleFunction -> SharedStyleInput -> SharedAnyStyleInput"]
  obj --> sheet["SharedSheetStyles, SharedSheetInput, SharedObjectSheet"]
```

## The data

- `SharedKey`, `SharedAutoLengthKey` and `SharedLengthKey` are declared in `sharedKey.ts` (see `sharedKey.md`).
  `SharedKey` is the union of the keys that `WebProperties` and React Native's view, text and image styles
  both have. It is written out: a key added by a newer React Native is not shared until it is added here.
- `SharedNativeValues` (private) is what React Native takes for each of those keys: a closed set of keywords
  (`display`, `position`, `overflow`, `flexDirection`, the alignments, ...), `number` only (`opacity`,
  `zIndex`, `flexGrow`, the border widths, `fontSize`, `lineHeight`, `letterSpacing`, ...), text or a
  number (`gap`, the radii, `flexBasis`, ...), a length (`number | string | null`: the sizes, the insets, the
  margins and paddings), a color (`string | number | null`), or text. A value of a shared key is
  `WebProperties[K] & SharedNativeValues[K]`: what the web takes, narrowed to what the platform takes. It
  is the formula that the derived type used, with the platform side written out.
- The platform also takes a list of objects for `backgroundImage`, `backgroundPosition`, `backgroundRepeat`,
  `backgroundSize`, `boxShadow`, `filter` and `transform`, and its own color object for the color keys.
  None of them is declared: a web value cannot also be an object of the platform, so the form could not
  have passed both sides. The text forms are.
- `NativeStyleTypes` is an interface with no member of its own. `@umber-style/react-native` merges
  `{ style: NativeStyleObject, elementStyle: NativeElementStyle }` into it (in `nativeStyle.ts`, which its
  entry loads), as an app merges `Register`. A sheet entry is typed by `style`. The `native` part reads
  `elementStyle`, what a styled component takes (an em where it is a length, #283), else `style`, else
  `{ readonly [key: string]: unknown }`.

- `NativeSheetMark` is `{ readonly [sheetMark]: true }` on a `unique symbol` that is only declared here: the
  mark exists for the compiler and never at run time, and it has one identity, this file's. The binding
  imports and re-exports it, so an entry of its sheets is assignable to the `NativeSheetEntry` of the shared
  declarations. `NativeSheetEntry` reads `NativeStyle`, so it is the binding's `NativeStyleObject` with the
  mark once the binding is loaded, and any keys with the mark before.
- `AnimatedDriver` is a slot like `NativeStyle`: `NativeStyleTypes['driver']` where a binding filled it, else a
  private opaque interface (`bind(context: never): unknown`, which any driver assigns to). The shared
  declarations only pass the value on (`configure({ animated })`), but a program that loads the binding also
  writes drivers against this name and hands the value back to the binding, so there it must be the binding's
  own type (#290). The binding's `AnimatedDriver` extends nothing of the core: it would refer to itself.
- These types were declared in `@umber-style/react-native`, whose declarations import `ViewStyle`, `TextStyle`
  and `ImageStyle` from `react-native`: the declarations of `umber-style/react-hybrid` loaded it, and a web app
  without `react-native` got TS2307 (#278). Here they name nothing outside the core.

## What it guarantees

- A shared key's value is assignable to what both the web style and the native style take for it.
- With no binding loaded, the top level of a shared style is checked (`display: 'grid'` is an error) and the
  `native` part takes any keys.
- With `isStrict` in `StyleTypeOptions` the web side is strict, and so is the shared style.
- `packages/react-hybrid/src/sharedStyleDrift.test.ts` compares the declaration with the installed React
  Native, in the default and the strict programs: the keys are equal, no value takes what the platform
  does not, and the only forms left out are the ones above.

## Decisions

- State and scheme blocks (#194). `SharedStyleObject` has an optional property for each of `@state hovered | pressed |
  focused | disabled` and `@scheme light | dark`, each a `SharedStateStyle` (`SharedProperties` plus state blocks, no
  `web` or `native` part). The keys are literals (`SharedStateKey`, `SharedSchemeKey`): the hybrid `state()` and
  `whenScheme()` return them, and the hybrid `at` has an overload for each, so a web-only key in a block at the top
  is an error. The `native` part adds the same blocks, each taking the platform's style, a shared style or a web
  style, so `native: { [whenScheme('light')]: { elevation: 2 } }` still compiles and state blocks inside `native`
  stay unchecked. Rejected: an index signature on `StateKey` (TypeScript merges `[when(x)]` and `[whenScheme(y)]`
  into one `string` index and checks it against `padding: number`, which broke code that compiled), and a
  generic `at` (the extra keys of an inferred type are not checked). `when()` cannot follow: its keys are open
  strings. A cost: `let k = state('pressed'); k = state('hovered')` no longer compiles in the hybrid entry.

- Declared, not derived. Rejected: a new package (the same table, more packaging), a types-only subpath of
  `umber-style` (still derived from React Native's types), and detecting `any` (two type paths in one
  type).
- The `native` part comes in by declaration merging, so the core knows no React Native type and the binding
  that has them fills it.
- With `isStrict` the length keys narrow to a number, a percentage and a length in `rem` (#193, #219): `SharedAutoLengthKey` (the
  sizes, the insets, the margins, `flexBasis`) add `'auto'`, `SharedLengthKey` (the paddings, the largest
  sizes, the gaps, the radii) do not, and `null` stays where `SharedNativeValues` takes it. Without it the
  value is what both take, so `'10px'` compiles. Narrowed because the platform draws only a number and a
  percentage by one spelling (the binding converts `px` and `rem`). `SharedRem` (`` `${number}rem` ``) is the one
  unit that is let in (#219): the web writes it as it is and React Native makes it a number with the `remBase`
  of `configure`, a base the author sets once and `rem()` of each binding reads. A `px` written by hand stays
  out, as one spelling for one value, but `SharedPx` is let in (#222): it is `` `${number}px` `` with a
  `unique symbol` mark that only `px()` puts on (a cast at run time, the value is the plain text), so
  `px(8)` compiles and `'10px'` is still an error. `SharedMs` carries the same mark for durations (and `SharedS`, `SharedDeg` and `SharedTurn` for seconds and angles, #281) and is
  no length. `em`, `vw` and `calc` have no equivalent. Keys the platform types as numbers only (`borderWidth`, `fontSize`, ...) are in neither list.
  Rejected: narrowing in loose mode too (it would break code that compiled).
- `fontWeight` is `(web & native) | number` (#202), so a theme whose weights are typed `number` needs no cast;
  the binding rounds a number that is not a weight (`convertValues` in `@umber-style/react-native`).
- `em()` (#282): `SharedEm` is taken by the length keys (both modes), by `lineHeight`, and by `fontSize` and
  `letterSpacing`, which React Native types as numbers. A styled component of the binding reads it against the font size (#283). Hand-written
  `em` text stays an error where the value is narrowed.
- `lineHeight` takes a unit (#215). A bare number means two things: a factor of the font size on the web,
  points on React Native, and one source cannot say which. So a shared `lineHeight` is `SharedPx | SharedRem
  | SharedLengthNumber` with `isStrict` (a bare number is an error; `web: { lineHeight: 1.5 }` stays the way to
  write a factor), and `number | SharedPx | SharedRem` without it (code that compiled still compiles).
  `SharedLengthNumber` is the number that a style function reads from a theme value written with `px()` or
  `rem()` (`SharedTheme` marks it, see `sharedTheme.md`): without a mark `theme.lineHeights.body` would be a
  `number`, and the type could not tell it from `20`. The mark does not cost anything where a number is taken: the
  type is `number & { mark }`. Rejected: a development warning for a bare number in loose mode. The hybrid entry
  is the code of `@umber-style/react` on the web and of `@umber-style/react-native` on a phone, and
  `lineHeight: 20` is a legal factor or points value in each, so a run-time check cannot see the shared
  source; a `@deprecated` tag marks a declaration (the key), not a value of its type, so it cannot mark the
  number alone.
- `SharedUseStyleValue`, `SharedEntry`, `SharedStyleProp` and the types of components stay in
  `umber-style`: they name a sheet entry and a component, which are not style-level.

## Limits

- The list of keys and the table follow the React Native that the repository installs. A newer one that adds
  a key or widens a value is seen by the drift test, not by the declaration.
- With `skipLibCheck: false`, a program that loads a binding still checks the binding's own declarations,
  which import `react-native`.
