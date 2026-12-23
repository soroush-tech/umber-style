# nativeStyle.ts

## What it does

Types only. It defines the style object of this binding (`NativeStyleObject`), the style of a styled component (`NativeElementStyle`), and the types built from them:
sheets (`NativeSheetStyles`, `NativeObjectSheet`, `NativeSheetInput`) and style functions
(`NativeStyleFunction`, `NativeStyleResult`, `NativeStyleInput`), and the animation and transition keys
(`NativeMotionStyle`), and the entry of a sheet of the binding (`NativeSheetEntry`, a `NativeStyleObject`
with the mark `NativeSheetMark`, both of the core, re-exported). It has no run-time code.

## Why it exists

A native style is the union of the platform's view, text and image styles. `NativeStyleObject` takes every
key of that union, each with the value type the platform gives it, so a key the platform does not have is a
compile error in an object literal. These types are used by `../style/createStyle.ts`, `../styled/styled.ts`, `../styled/toNativeStyle.ts`,
`../types.ts`, and `index.ts` re-exports the file. It imports only types from `react-native`.

## The logic

```mermaid
flowchart TD
  v["ViewStyle"] --> u["union ComponentStyle"]
  tx["TextStyle"] --> u
  im["ImageStyle"] --> u
  u --> keys["KeyOf: every key of every member"]
  u --> vals["ValueOf: the type of a key in the members that have it"]
  keys --> nso["NativeStyleObject"]
  motionKeys["NativeMotionStyle: animation and transition keys, as the web writes them"] --> nso
  vals --> nso
  nso --> sheet["NativeSheetStyles: Record of NativeStyleObject"]
  nso --> element["NativeElementStyle: em also taken where it is a length"]
  element --> fn["NativeStyleFunction: props and theme -> style, null, undefined or false"]
```

## The data

`NativeStyleObject` is `{ [K in KeyOf<ComponentStyle>]?: ValueOf<ComponentStyle, K> } & NativeMotionStyle`:
every key optional, nothing nested, no `label`. `NativeMotionStyle` has the `animation` and `transition`
shorthands and their longhands, with text values (a time also as a number of milliseconds). `NativeObjectSheet<K>` is `Record<K, NativeStyleObject> & { call?: never }`.

`NativeSheetMark` is `{ readonly [sheetMark]: true }` on a `unique symbol` that is only declared: the mark
exists for the compiler and never at run time. `NativeSheetEntry` is `NativeStyleObject & NativeSheetMark`
once this file has filled the core's `NativeStyleTypes`. Both are declared in the core
(`packages/core/src/style/sharedStyle.ts`) and only re-exported here (#278), so the mark has one identity and
the shared declarations of `umber-style` name them without loading this binding.

`NativeElementStyle` is `NativeStyleObject` with `` `${number}em` `` (so a `SharedEm`) added to the keys of
`LENGTH_KEYS`, to `width` and `height` of the two shadow offsets, and to `translateX` and `translateY` of a
`transform` list: the places a styled component reads an em (`em.md`). `NativeStyleInput`,
`NativeStyleResult` and the `style` prop (`NativeLiveStyleObject` of `../types.ts`) use it; sheets, `css()`,
`apply()` and the plugins use `NativeStyleObject`, which is assignable to it.

## What it guarantees

- An unknown key is an error in an object literal.
- `KeyOf` and `ValueOf` distribute over the union, so a key shared by two styles keeps the type of each member
  that has it.
- A function is not taken for an object sheet: `{ call?: never }` makes the compiler try the object form first
  and fail for a function, so overload resolution reaches the function form.

## Decisions

- One union style, not one per component: a style made once may be used on a view, a text or an image.
- The animation and transition keys are in the type for every app, with the entry or without: a shared
  style writes them in its shared part, where the web runs them. Without the entry they are dropped at run
  time with a development warning. `NativeMotionStyle` is an object type, not an interface, so that the
  intersection keeps the index signature that `Record<string, unknown>` needs.
- The keys of the platform alone are `Omit<NativeStyleObject, keyof NativeMotionStyle>`: the type test of
  `units.test.ts` reads those.
- The file also merges `{ style: NativeStyleObject, elementStyle: NativeElementStyle }` into the core's `NativeStyleTypes` (`declare module '@umber-style/core'`), so a sheet entry is typed by `style`, and the `native` part of a shared style is checked against `elementStyle` in every program that loads the binding (#197). Without the binding the part takes any keys.
- The `native` and `web` parts of a shared style, and the condition and media keys, are not keys of this
  type, although `toNativeStyle` reads them at run time. The reason is not recorded in the code.

- The entries of the binding carry a mark that a plain object lacks, so that `SheetStyleProp` can take
  the entries and refuse a plain object (#89, decision 3 of the owner). The mark is required, not optional:
  an optional mark is met by an object that has none. The cost is that the type of an entry is no longer
  `NativeStyleObject` alone; it is still assignable to it, so an entry goes wherever a native style does.

## Limits

- The platform types some lengths loosely (the sizes, margins, paddings, `gap`, the radii and the
  translations take an animated node, which accepts any text), so `NativeStyleObject` does not refuse an em
  there: a sheet refuses it in the types only under the other keys (`fontSize`, `letterSpacing`,
  `lineHeight`, the border widths, the shadow offsets), and leaves it out at run time under all of them. For
  the same reason a color takes any text.
- Nothing here is checked at run time; `../styled/toNativeStyle.ts` and `../window/warnStyle.ts` handle values the types cannot
  reject.
