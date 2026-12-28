# animation.ts

## What it does

`animation()` turns a keyframes name and a few options into the `animation-*` longhands as a camelCase
style object; `animations()` joins several of those into the comma lists CSS takes for more than one
animation. The result spreads into a `styled` object or a `StyleSheet.create` entry, or is
interpolated alone on a template line.

## The model

- **Longhands, not the shorthand**, in the order the design studio's writer writes them, so the CSS
  of an effect equals the studio's (`animationComposition` last, and only when it is not `replace`).
  The tests compile the object with the engine and compare the text.
- **The defaults are those the studio writes**: easing `linear`, delay 0, one iteration, `normal`,
  fill `none` (the default of CSS), `auto` timeline, range `normal` to `normal`.
- **`easing` is the default easing of each keyframe**, not a curve over the whole effect: CSS has no
  effect-wide easing, and the easing of a keyframe block wins.
- **The duration is required on the document timeline.** On `scroll()`, `view()` or a name the
  timeline sets the pace, so it defaults to `auto`. The type is a union on `timeline` that says so,
  and a call that slips past it (plain JavaScript) throws a `TypeError`.
- **`iterations` is written as CSS takes it**: `Infinity` becomes `infinite`, the one spelling of an
  endless count for CSS and for the React Native driver. A negative number or `NaN` is a `RangeError`
  in every build. Zero and a count that is not whole are valid CSS and pass through.
- **Times pass through**: a number stays a number in `animation()` (the engine writes it as
  milliseconds); `animations()` has to write a list, so it turns each into `<n>ms` with `formatTime`.
- **`reduce` (default `end`) shows the element as it is when its motion is over**, with a block
  `@media (prefers-reduced-motion: reduce)` after the longhands (`reducedAnimation`).
  - An animation that holds its end (fill `forwards` or `both`, a whole count) is landed there: duration
    and delay `0s`, one iteration, fill `both`, the document timeline (a scroll timeline would otherwise
    keep the pace), and the direction that makes one pass end on the keyframe the real animation ends on:
    `reverse` for the first keyframe, `normal` for the last. It is the first for `reverse` with any count,
    `alternate` with an even one and `alternate-reverse` with an odd one; a count of 0 stays at its start.
  - Any other (fill `none` or `backwards`, endless, a count that is not whole) is removed:
    `animation-name: none` alone, so the element has its own style. Rejected: landing on a keyframe in
    the middle for a fractional count, which CSS cannot be told to do with these longhands.
  - The longhands themselves never change; `none` writes no block. The block is worked out from the
    options, so a longhand written over the result does not change it.
  - `animations()` joins the longhands that any block sets, in place: a removed animation is `none` in the
    names and keeps its own values in the others, a landed one keeps its name, and an animation with no
    block counts as its own values. A list whose animations are all removed sets the names alone.
- **`animations()` takes animations, not triggered ones.** The join keeps the longhands and the
  reduced-motion block and nothing else, so an `on('enter')` result would lose its trigger and play on
  load. It is refused: its `timelineTrigger` key does not assign to the parameter, and at run time it is
  a `TypeError` that names the form that works, `on('enter', animations([a, b]), options)`.
- **Joining**: when one animation has a composition and another does not, the other counts as
  `replace`, so the lists stay the same length.

```mermaid
flowchart TD
  opts["options"] --> dur{"timeline is auto and no duration?"}
  dur -->|yes| err["TypeError"]
  dur -->|no| checks["check the name and the range"] --> count{"iterations negative or NaN?"}
  count -->|yes| bad["RangeError"]
  count -->|no| obj["longhands in the studio's order, Infinity as infinite"]
  obj --> comp{"composition is replace?"}
  comp -->|yes| out["style object"]
  comp -->|no| add["+ animationComposition"] --> out
  out --> trig{"animations([...]): an item with a trigger?"}
  trig -->|yes| refused["TypeError"]
  trig -->|no| many["join each longhand with ', '"]
```
