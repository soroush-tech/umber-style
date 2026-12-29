# scrub.ts

## What it does

`scrub(value, effect)` turns a value from 0 to 1 into the position of an ordinary CSS animation. It
returns the style of the animation paused, with `animation-delay: calc(<value> * -<duration>)`.

## The model

- **JavaScript writes one variable, CSS does the rest.** A paused animation with a negative delay shows
  the moment `-delay` into its timeline. Making that delay a `calc` of the variable of a `styleValue`
  makes the browser move the animation whenever the variable changes: the keyframes, their easing and
  the reduced-motion block stay in the class, and nothing is written to a `style` attribute. This was
  checked in Chromium (`scrub.browser.test.ts`): the computed style follows every `set`, and an easing
  applies along the value.
- **The effect is what `animation()` returned, or its options.** Options are passed to `animation()`
  first, so there is one path. A longhand is read back from the style object, so `scrub` sees what
  `animation()` wrote and does not duplicate its defaults.
- **What is refused, and why.** The delay is the position, so the effect's own delay must be 0 and the
  effect must run once (`iterations` 1): a repeat would need a modulo of the value that CSS `calc` can
  say but that this function does not promise. The duration is read as milliseconds from a number or
  `ms`/`s` text because the product `value * -duration` needs a number: a token (`var(--x)`) cannot be
  multiplied by a number the engine knows, and `auto` has no duration. A scroll or view timeline has no
  clock to delay, so the timeline must be `auto`. A duration of 0 has no positions. Rejected instead of
  handled: iterations other than 1, comma lists of animations (a list is not a duration).
- **The fill is `both`.** At a value of 1 the delay equals the duration, so the animation is exactly at its
  end, where a `none` fill would drop it. `both` also holds the first keyframe below 0. A value outside
  0..1 is held at an end and not an error.
- **The reduced-motion block is the one of a held animation, and last.** Where the effect has a block,
  it is written again for the fill that `scrub` writes (`both`): the block of an effect with fill `none`
  removes the animation, and a scrubbed animation holds its end. Under the query the block's delay (`0s`)
  replaces the `calc`, so the animation sits on its end state.
- **The value must hold a number.** A percentage or text would make a `calc` that is not valid.

```mermaid
flowchart TD
  eff["effect: AnimationStyle or AnimationOptions"] --> sty["animation(options) when it has options"]
  sty --> split["split off the reduced-motion block"]
  split --> chk{"duration in ms, delay 0, once, document timeline?"}
  chk -->|no| err["RangeError or TypeError"]
  chk -->|yes| out["longhands, delay calc, fill both, paused, then the block"]
```
