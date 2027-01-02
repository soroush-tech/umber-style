# motionSteps.ts

## What it does

`translateSteps(steps, settings)` turns the steps of an animation, as `keyframes` was given them (an object, or an array of blocks), into the
steps the animation library takes. `findEndOffset(count, direction)` and `readEndStyle(style, readSteps)` say
where a finished animation leaves a view, for reduced motion. `ANIMATED_KEYS` is the set of style properties
the library animates on React Native.

## Why it exists

The steps of a shared animation are written for the web: lengths in `px` or `rem`, keys the platform does
not have, an easing per step written as text. The library takes native styles keyed by offset, and drops a
key it does not animate without a word. This file makes the steps native, as a style is made native, and
says in development what is dropped. `animatedDriver.ts` is its only importer.

## The logic

```mermaid
flowchart TD
  steps["steps of keyframes"] --> each["each key, cut at its commas"]
  each --> offset["offset: from is 0%, to is 100%, a percentage as a number"]
  each --> step["the step"]
  step --> motionKey{"an animation key in it?"}
  motionKey -->|"animationTimingFunction"| easing["read by the entry: a name or an easing object, dropped when it cannot be read"]
  motionKey -->|"animationComposition"| composition["ignored, warning: the library does not compose steps"]
  motionKey -->|"another"| ignored["ignored, warning: the web ignores it in a step"]
  motionKey -->|"no"| native["toNativeStyle: lengths to numbers, web-only keys dropped"]
  native --> animatedQ{"a key the library animates?"}
  keepKey --> transformQ{"a transform as text the library reads?"}
  transformQ -->|"no"| dropTransform["dropped from the step, warning; none becomes no transform"]
  animatedQ -->|"no"| dropKey["dropped from the step, warning"]
  animatedQ -->|"yes"| keepKey["kept"]
  keepKey --> merge["merged into the step of its offset, the later winning"]
  easing --> merge
  endNode["readEndStyle(style)"] --> rules["each animation of the style"]
  rules --> fills{"fill mode forwards or both?"}
  fills -->|"no"| skip["nothing"]
  fills -->|"yes"| endOffset["findEndOffset: 100% or 0% from the count and the direction; none for infinite or a count that is not whole"]
  endOffset --> endStep["the step of that offset, without its easing, merged in order"]
```

## The data

`LibrarySteps` is a record from an offset (`'0%'` to `'100%'`) to a native style. `StepSettings` is `{ remBase,
name, readEasing }`: the base of `rem`, the component for the warnings, and the entry's reading of an easing.
A length in `em` of a step is read against the step's own `fontSize`, else `remBase` with a warning (#283,
`../native/em.md`): a step has no element.
`ANIMATED_KEYS` is the list of the keys of `STYLE_PROPERTIES_CONFIG` (`src/common/style/config.ts` of
react-native-reanimated 4.9.0) that the library does not set to `false`. It holds the nine logical border
keys 4.9 added (`borderInlineColor`, `borderInlineStartColor`, `borderInlineEndColor` and the `Width`,
`StartWidth` and `EndWidth` of `borderBlock` and `borderInline`). The platform's style types (0.89) do not have
them, so TypeScript does not offer them in a native style; the widths are lengths all the same
(`../native/units.md`).

## What it guarantees

- A marked value stays one, with each of its values made native as a step with that value alone would be
  (`translateMarked`); `animatedDriver.ts` resolves it for a direction.
- A step is turned into a native style as a style is (`toNativeStyle`, with no condition and no motion):
  `'8px'` is `8`, `'1rem'` is `remBase`, a selector or a custom property is dropped with its warning.
- A key the library does not animate is dropped from the step with a development warning that names it; the
  library would drop it without one (`src/common/style/createPropsBuilder.ts` of 4.8.0, 89-95).
- The steps of one offset are merged, the later winning, as `keyframes` of the core merges the steps of the object form. A block of the array form becomes a step keyed by its offset in percent, with its `easing` as `animationTimingFunction` and its `composition` as `animationComposition`; two blocks of one offset therefore reach the library as one step. The library would merge them itself (`processKeyframes` of `src/css/native/normalization/animation/keyframes.ts` of 4.8.0 merges equal offsets, the later winning), so no property is lost. An easing is: the web keeps the easing of each block for its own properties, and the merged step has one, the later. When blocks of one offset carry different `easing` values, a development warning says so (`the steps at "50%" have different easings ...`); equal easings do not warn. The library has no composition (no `animationComposition` in its source), so a composition is ignored with a development warning; the web does allow `animation-composition` in a block.
- A transform written as text in a step reaches the library only when the library reads every function of
  it (`readTransform` of `motionText.ts`): `none` becomes no transform (`[]`), which 4.7 does not read, and
  other text is dropped with a development warning, because 4.7 throws for it and 4.8 ignores it.
- `findEndOffset` follows the cycles: a normal animation ends at 100%, a reversed one at 0%, an alternating
  one where its last cycle ends (`alternate` with an even count ends at 0%), a count of 0 where it starts.

## Decisions

- An end step is merged only for a finite animation that fills forwards: without `forwards` or `both` the
  web shows the view's own style after the animation, and an infinite animation has no end.
- The list of keys is copied from the library rather than read from it: its configuration is not part of
  its public API. A key it animates on one platform only (`shadowOffset`, `shadowOpacity` and `shadowRadius`
  not on Android; `elevation` and `overlayColor` only there) is in the list.

## Limits

- The list follows 4.9.0; a key the library adds or drops later is not followed until the list is. An older
  version in the peer range drops a key it does not animate from a step without a word: 4.7 five keys
  (`borderCurve`, `experimental_backgroundImage`, `verticalAlign`, `writingDirection`, `objectFit`), and 4.7
  and 4.8 the nine logical border keys of 4.9. The library's source marks those nine as React Native 0.90;
  none of them was seen on a device.
