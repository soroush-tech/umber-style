# sharedCommon.ts

## What it does

Declares the types that every build of `@umber-style/react-hybrid` shares: the shapes of `styled`, `StyleSheet`, `css` and `apply` in shared code,
`SharedStyleBase<T>` (the styling of one theme shape that the web, React Native and server components
all have), and the declarations of the default style's functions (`styled`, `StyleSheet`, `useStyle`,
`withStyle`, `useStyleValue` (the common form: `useStyleValue(10)` or `useStyleValue('10%')`, `[value, set]`), `useTheme`, `withTheme`, `ThemeProvider`, `Direction` (with `DirectionProps`), `ThemeScript` (with `ThemeScriptProps`: the web binding's script, nothing on React Native), `apply`, `css`, `themeClass`, `when`, `whenScheme`, `keyframes`,
`globalStyles`, `Global`, `ThemeScope`, `useThemeClass`, `CacheProvider`, `useMediaQuery`, `useSwitchTheme` and `useSelectTheme` (the six that the server build exports as client references, #200: a server component renders `ThemeScope` and `CacheProvider` and cannot call the hooks), `configure`, `alpha`, `at`, `state`, the arithmetic helpers `multiply`, `divide`,
`add`, `subtract`, `negate`, `defineTheme` (declared as `typeof` the core's, so its result type, with the modes of the marks under `$modes`, is the core's; with the types `DefinedTheme`, `ThemeModes` and `ThemePath`), the four marks of a theme `variable`, `fallback`, `val` and `asIs`, and
`createCache` with its types `UmberCache` and `UmberCacheOptions`, which the bindings re-export from
`@umber-style/cache`). The style types that both the web and React Native understand (`SharedStyleObject` and
the types built from it) are not declared here: they are declared in `packages/core/src/style/sharedStyle.ts` (#197)
and re-exported by name, so a program without `react-native` has them checked too. Types and declarations only; it
is never loaded.

State and scheme keys are literal here (#194). `state<N>(name: N)` returns `` `@state ${N}` `` and `whenScheme<S>(scheme: S)`
returns `` `@scheme ${S}` ``, so a key is a real property of the object it computes, and the core's
`SharedStyleObject` has an optional block for each of them, each checked as `SharedStateStyle` (no `web` or `native`
part). `at` has three declarations, in this order: `SharedStateKey`, then `SharedSchemeKey` (both with a
`SharedStateStyle` body), then `NestedKey` with a `WebNested` body. A body with a web-only key fails the first two,
falls to the third, and its `Record<K, WebNested>` is rejected by the block at the top of a shared style; inside
`web` the third result is valid, so web-only keys stay valid there. No index signature is used: it would make the
string index of `[when(x)]` next to `[whenScheme(y)]` fail against the sibling keys, which the literal keys avoid
(a string index is not checked against optional properties). `when()` keeps its open `ThemeKey`, so its block is
not checked. The `at` and `state` of the web and React Native entries are the core's and are unchanged.

The four marks are `typeof` the core's marks, so they carry its brand (the symbol index signature that the type of `defineTheme` reads), and `defineTheme` is `typeof` the core's, so the two cannot drift apart, without a new export. The theme of a shared style function is `SharedTheme<T>` (declared in the core, `packages/core/src/style/sharedTheme.ts`, and re-exported here), the theme as React Native holds it with the length tokens as numbers, because the shared code runs on React Native, where the binding converts them before a style function sees the theme (#11, changed by #195). `SharedAnyStyleInput<T>` (core's `SharedStyleInput<T, any>`, for a list of styles written for different props) is re-exported here like the other shared style types. `SharedStyled<T, K>`, `SharedStyleSheet<T, K>` and `SharedStyleBase<T, K>` take the length keys `K` (default the default keys; `createStyle` infers it from its `lengthKeys` option, #195, 2026-12-18; the option goes in 1.0, `K` stays and is given explicitly, #234), and `SharedStyled` and `StyleSheet.create` take the theme as `NoInfer<SharedTheme<T, K>>`, so the type arguments are inferred from the style and not from the theme. `keyframes`, `globalStyles` and `Global` take `SharedTheme<T, K>` as well (#253): a function of a keyframes step or of global styles receives the shared theme like a style function, so the four assign to `SharedStyleBase<SharedTheme<T, K>>` members with no cast. `useTheme`, `withTheme` and `ThemeContext` keep the raw `T`, they hold real values. On the web the value is still a string, so arithmetic on a token compiles and is `NaN` there; that is a documented caveat. In `SharedStyleSheet` the overload for a function of the theme comes before the one for an object: a function with no parameter is not context-sensitive, so its result is typed once, by the first overload that is tried, and an object sheet tried first left its keyword values widened to `string` (`flexDirection: 'row'` did not compile).

## useStyleValue in the shared types

`SharedStyleValue<V>` has `get()` and nothing else: that is the one thing the web value and React Native's
shared value have in common, besides being a legal property value of a style on both. A value of it is accepted
at the top level of a shared style (the core's `SharedProperties`), also in the `web` part (a web `LiveValue` is the
same shape); it is not accepted in `native`, whose values are typed by the React Native binding. The hook has
two overloads, a number and a percentage as text, as both bindings do: the setter keeps the kind of the
first value (`SharedStyleValueSetter<V>`: `V` or a function of the previous `V`), so one source reads
`get()` as the same kind on both. The unit argument, the helpers, `.value` and the animations are left to
the entries of the platforms: they are not shared. On React Native the hook works with no animated entry too: it gives a plain value that renders the calling component on each set, which `get()` and the setter treat as the library's value is treated (a driver animates with no render).
Rejected: one signature over `number | SharedPercent`, which the bindings' own overloads would not match,
so a shared source could not take the styling of either binding.

## Why it exists

`shared.ts` and `shared.server.ts` differ in a few members and agree on the rest. This file holds the rest
once, so the two cannot drift. It is imported by both (`export * from './sharedCommon'`).

## The logic

```mermaid
flowchart TD
  core["@umber-style/core: SharedStyleObject, SharedProperties, SharedStyleValue and the types built from them"] --> reexport["re-exported by name"]
  rn["@umber-style/react-native: merges NativeStyleObject into NativeStyleTypes"] -.-> core
  value["SharedStyleValue: get() only"]
  value --> hook["SharedUseStyleValue: number or percentage in, value and setter of that kind out"]
  reexport --> obj["SharedStyleObject"]
  obj --> fn["SharedStyleFunction: props and theme -> result"]
  obj --> sheet["SharedSheetInput, SharedObjectSheet"]
  obj --> entry["SharedEntry: sheet entry or marked native entry"]
  entry --> sheetProp["SheetStyleProp: entries, handles, falsy values, nested lists"]
  fn --> styled["SharedStyled"]
  sheet --> ss["SharedStyleSheet: object form usable at once, function form for useStyle"]
  entry --> base["SharedStyleBase<T>"]
  styled --> base
  ss --> base
  base --> decl["declared constants of the default style"]
  wrappers["PropsTaking, StyleWrapper, WrappedComponent of the React binding"] --> base
  stateProps["StateProps of the core"] --> comp["SharedStyledComponent: tag props, own props, state props, as, style"]
  comp --> styled
```

## The data

- `SharedStyleObject` (the core's): the keys valid on both platforms (a number, a percentage and `auto` are; `grid` and
  `10px` are not), plus `web` (merged over the rest on the web, dropped on native) and `native` (the
  other way round).
- `SharedEntry`: a class name on the web, a registered style object on React Native (`NativeSheetEntry`
  of the core, with the mark that the binding re-exports); pass it on, do not read it.
- `SheetStyleProp`: what a `style` prop that takes sheet entries only takes in shared code (#89): a
  `SharedEntry`, a handle (`ThemedEntry`), `false`, `null`, `undefined` and nested lists; a plain object
  and a string are type errors. `SharedStyleProp` takes handles too.
- `SharedStyleSheet.create` given a function returns the definition and a handle for each name
  (`ThemedEntries<K, 'resolve' | 'prepare'>`, the own members of both platforms' sheets left out), and
  `useStyle` has an overload for it. `ThemedEntry` is exported with `SheetEntry`.
- `withTheme` and `withStyle` of `SharedStyleBase` take the types of the React binding (`PropsTaking`,
  `StyleWrapper`, `WrappedComponent`, re-exported here) over `SharedEntry`: `withStyle` has the three
  overloads of `useStyle`, so the `styles` of a wrapped component are typed as `useStyle(sheet)` returns them
  in shared code. At run time each platform's own wrappers come from its binding (`export *`).
- `MotionOptions`: `{ animated?, remBase? }`, the options of `createStyle` and `configure` that React Native
  reads (the `animated` of `umber-style/react-native/animated`, and the `remBase` that `1rem` is, 16 by
  default) and the web accepts and ignores (its CSS runs the animations, the browser knows `rem`). `lengthKeys`
  is not here: it comes with `DefaultStyleOptions` and `StyleOptions` of the web binding (`TokenOptions`).
  `setNonceSource` and its type `NonceSource` are declared here too: every build exports them (the web, the
  server build and React Native), and nothing reads them on React Native. The animation and
  transition keys are in both platform types (`NativeMotionStyle` of the React Native binding), so a shared
  style writes them in its shared part.
- `SharedStyledComponent` takes the state props `pressed`, `hovered` and `focused` (`StateProps` of the core, which the
  React Native binding re-exports), so shared code can tell a component its state; React Native reads them, the web does not
  (its selectors decide). `state(name)` is declared with the core's `StateName` and `StateKey`.
- With a component in `as`, both also take that component's props (#322), through the call signature `CallWithAs`, the
  same form as the React Native binding's (`packages/react-native/src/asTypes.md`): components only,
  because React Native takes no tag name, with the props of the tag that the target does not name, and ahead of the
  props of the tag with `as?: ElementType`, which every call without a component in `as` keeps. The types are written
  here and not imported: these declarations load no binding's but the React one. On the web a host such as `View` gets
  `as` as a prop unless its filter rejects it, which the types do not see. The constraint of `As` and the tag's
  required props are what keep a wrapper assignable and a literal of a generic call typed (#419).
- `SharedPublicComponent<C, P>` is `SharedStyledComponent<C, P>` without the state props (both are built on one private
  `SharedComponentProps`). A library exports its component with it, `export const Button: SharedPublicComponent<typeof
  Pressable, Props> = Root`, with no cast: a component that takes the state props is assignable to one that does not,
  and `Root` keeps them inside the library. Rejected: an option of `styled` (a run-time surface on both bindings that
  would hide the props inside the library too) and an `Omit` helper over the component (paid per component in type
  cost). It is not in `@umber-style/react-native`.
- `SharedStyled` checks `mapProps` as the bindings do: it has a `MapPropsFits` of its own (see `packages/react/src/styledTypes.md`), captures the parameter `In` from `StyledOptions<unknown, In>` and the factory has `this: MapPropsFits<ComponentProps<C> & P & StateProps, In>`.
- `SharedStyled`: the own props `P` of a component are its type argument or, with none, inferred from the
  annotation of a function style, through a private mapped type (`SharedOwnProps`) that makes `theme`
  `unknown` there, so the annotation's `theme` is checked against the theme `T` of the style; the component
  takes `P` without `theme` (#117).
- `SharedPercent` (the core's): `` `${number}%` ``. The arithmetic helpers take numbers, percentages or lengths in
  `rem` (`SharedRem`, the core's, `` `${number}rem` ``); `divide` by 0 throws a `RangeError`; a token is a number
  on React Native and a `var(--x)` reference on the web, so the result there is a CSS `calc()`. A `SharedRem`
  operand gives `number | SharedRem` (the web gives a length in `rem`, React Native a number), both of which a
  strict length key takes. A `SharedEm`, `SharedS`, `SharedDeg` or `SharedTurn` operand gives its own type
  (#282), and `add` and `subtract` take one unit only, `deg()` with `turn()` giving a `SharedDeg`; a sum of two
  units matches no overload.
- `rem(n)` is declared `(n: number) => SharedRem` (#219): the web binding returns `'14rem'`, React Native the number
  of pixels, which the type does not say, since a strict length key takes either and the author never reads it.
  Implemented in the core (`units.ts`, the web) and in `@umber-style/react-native` (`unitValues.ts`); the umbrella
  re-exports both through its runtime entries.
- `px(n)` and `ms(n)` are declared the same way (#222), with `SharedPx` and `SharedMs`; one value gives one, two
  or more give a tuple (overloads), and a spread of an array of unknown length gives either. The type is a
  brand (`SharedPx` is `` `${number}px` `` with a mark only `px()` puts on), so a strict length key takes
  `px(8)` and still refuses `'10px'`, and `SharedTheme` maps a `px()`, `rem()` or `ms()` value to a `number`
  wherever it is in a theme. At run time React Native gives the number, which the type does not say.

## What it guarantees

- The style types are the core's, unchanged in name and meaning; `sharedStyleDrift.test.ts` keeps them in line
  with the installed React Native (see `packages/core/src/style/sharedStyle.md`).
- No code is emitted.

## Decisions

- Every type of the core that these declarations name is exported here too (#108): `ColorScheme`, `DeepPartial`, `GlobalStylesInput`, `KeyframesInput`, `KeyframesOptions`, `StaticTemplateValue` and `ThemedEntries` join the ones already exported, so a library over `@umber-style/react-hybrid` that hands an API on as a value can name them without a dependency on the core. `CachePlugin`, the type of the `plugins` option (#113), is exported as the bindings export it. The other entries of the umbrella re-export a binding whole.
- `Register` (the core's) is exported with `Theme` (the React binding's, which extends the core's): an app fills `Register` from this entry too, and `Theme` takes the shape of its themes. The declarations of this file are written with `Theme`, which a declaration prints by name, so what an app registers or merges reaches them.
- This file imports from `@umber-style/core`, `@umber-style/core/internal` and `@umber-style/react` only (#278): `NativeSheetEntry`, `StateProps` and `AnimatedDriver` are the core's, and are exported here (`AnimatedDriver` and `NativeSheetEntry` as the check of the core's names requires). Where the binding is loaded, `AnimatedDriver` is the binding's own and `NativeSheetEntry` its style with the mark; else the driver is opaque and the entry takes any keys (#290). Importing them from `@umber-style/react-native` made the declarations of the web and server entries load that binding and, through it, `react-native`, which a web app does not have (three TS2307 with `skipLibCheck` off). The binding's declarations load for the `react-native` condition only (`shared.native.ts`).
- The sheet in object form carries `{ call?: never }`, so a function is not accepted by the object
  overload (the comment: the compiler tries the object form first).
- `css` puts the styles argument last in its overload list, so that a mistake in a style object is
  reported against a style.
- One style module for both platforms passes `animated` to the shared `createStyle`: the type takes it on
  every build, so the module type-checks once. The value comes from a file of the app that a bundler picks
  for each platform (`motion.native.ts` exports the entry's `animated`, `motion.ts` exports `undefined`),
  so the web never imports the animation library. Rejected: a web stub of the entry in the umbrella (logic
  in a package that only re-exports), and leaving the option off the shared type (the one module would need
  a cast or two calls).
- `useTheme` is common to all three builds; in a server component it returns the base theme and a
  `'use client'` component gets the nearest provider's values with the code unchanged.

## Limits

- The file declares; the implementations are in the bindings. Whether a declaration matches them is shown
  by `sharedSource.test.tsx`, `sharedNames.test.ts` (every declared name exists in the web, React Native and
  server builds), `sharedStates.test.tsx`, `sharedTypes.test.tsx`, `sharedConditions.test.tsx` and
  `styleTypes.strict.test.tsx`.
