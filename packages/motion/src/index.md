# index.ts

## What it does

The entry of `@umber-style/motion`, the package for animation. It depends on `@umber-style/core`
alone and knows no framework and no DOM, so one source serves plain JavaScript, React, Vue and React
Native. The rest of the package (motion tokens, keyframes, animations, transitions, timelines and
triggers) is added by the tasks of the epic #150.

It holds no logic: it names what is public, and every other module of `src/` stays internal. The test
beside it lists the exports, so a helper cannot become API by accident. Server components get the same
exports through `index.server.ts`.

## The model of an easing value

An easing is a CSS string: the value of `animation-timing-function` or `transition-timing-function` as
written. It is not an object and not a function, so it goes into a style as it is, the cache writes it
into a rule unchanged, and a test compares it as text. `hold`, `cubicBezier`, `steps`, `linear`,
`spring`, `bounce`, `wiggle` and `overshoot` make such strings (`easingValues.ts`).

Behind the strings is the **description**, the `Easing` type: the studio's JSON shape (`kind` tag,
camelCase fields), which `toCss` writes to CSS and `fromCss` reads back. The code of the easing, the
number formats and the timing model are ports of the design studio's Rust crate, pinned to its
recorded fixtures (`fixtures/README.md`).

## The modules

| Module                   | What it holds                                                  |
| ------------------------ | -------------------------------------------------------------- |
| `easing.ts`              | The types of an easing description                             |
| `easingCss.ts`           | `toCss`, `fromCss` and the rules for the inputs of `linear()`  |
| `easingValues.ts`        | `hold` and the constructors that return CSS strings            |
| `presets.ts`             | The studio's named easings as values                           |
| `easingHelpers.ts`       | `reverseEasing`, `mirrorEasing` and `anticipate`               |
| `evaluate.ts`            | `evaluate`: the progress of an easing at a time                |
| `physics.ts`             | The damped oscillator and the four physics curves              |
| `sampleLinear.ts`        | A physics curve as the points of a `linear()` ramp             |
| `number.ts`              | The three ways a number is written into CSS                    |
| `timing.ts`              | `progressAt`: a clock reading into an iteration and a progress |
| `interpolate.ts`         | `mix`, `interpolate`, `clamp`, `progress`, `wrap`              |
| `animation.ts`           | `animation`, `animations`: the `animation-*` longhands         |
| `transition.ts`          | `transition`, `transitions`: the `transition` list             |
| `timeline.ts`            | `scroll`, `view`, and the named timelines and their scope      |
| `time.ts`                | A duration or a delay: a number in ms, or text such as a token |
| `trigger.ts`             | `on` (hover, focus, active, toggle, enter) and `toggle`        |
| `inView.ts`              | The in-view observer that starts itself, and `observeInView`   |
| `reduce.ts`              | The `reduce` option and the `prefers-reduced-motion` keys      |
| `stagger.ts`             | `stagger`: the delay of each child of a list                   |
| `frame.ts`               | The frame loop: `frame`, `cancelFrame`, `frameData`, `time`    |
| `styleValue.ts`          | `styleValue`: a number a style reads, changed in place         |
| `derivedValue.ts`        | `transformValue`, `mapValue`: a value worked out of others     |
| `springValue.ts`         | `springValue`: a value that follows a target with a spring     |
| `followValue.ts`         | `followValue`: a value that follows another with a transition  |
| `animate.ts`             | `animate`: a value, an element or a sequence, and its controls |
| `animateOptions.ts`      | The options and controls of `animate`, and what checks them    |
| `animateValue.ts`        | The animation of a value on the frame loop                     |
| `animateElement.ts`      | The animation of an element through `element.animate`          |
| `animateTarget.ts`       | Which of the two a target is, and what a server gets           |
| `animateSequence.ts`     | A sequence: where each segment starts, one set of controls     |
| `driver.ts`              | The window, reduced-motion and cleanup helpers of the drivers  |
| `scroller.ts`            | Reading and writing the scroll of the page or a container      |
| `scrub.ts`               | `scrub`: an animation paused and put where a value says        |
| `pointerValue.ts`        | `pointerValue`: where the pointer is in a box, 0 to 1          |
| `scrollVelocityValue.ts` | `scrollVelocityValue`: how fast a scroller moves               |
| `scrollTo.ts`            | `scrollTo`: a scroll to a target, with easing and controls     |
| `smoothScroll.ts`        | `smoothScroll`: an optional glide of the wheel                 |
| `scope.ts`               | `scope`, and the hook that effects and listeners register with |
| `createEffect.ts`        | `createEffect`: an effect of your own, one write per frame     |
| `attrEffect.ts`          | `attrEffect`: attributes from values                           |
| `propEffect.ts`          | `propEffect`: object properties from values                    |
| `listen.ts`              | `listen` and `noop`: the event helper of the listeners         |
| `hover.ts`               | `hover`: a pointer enters and leaves, touch ignored            |
| `press.ts`               | `press`: pointer and key presses, hold, count, cancel          |
| `inViewElement.ts`       | `inView`: an element enters and leaves the view                |
| `scrollInfo.ts`          | `scrollInfo`: where a scroller is on both axes, per frame      |
| `resize.ts`              | `resize`: the window or an element changes size                |
| `delay.ts`               | `delay`: a function run after a time on the frame loop         |
| `pipe.ts`                | `pipe`: functions composed left to right                       |
| `snap.ts`                | `snap`: round to a step or to the nearest point                |

```mermaid
flowchart LR
  values["easingValues: cubicBezier, steps, linear, spring, ..."] --> css["easingCss.toCss"]
  css --> sample["sampleLinear (physics kinds)"] --> physics["physics"]
  css --> number["number"]
  text["CSS text"] --> from["easingCss.fromCss"] --> desc["Easing"]
  desc --> evaluate["evaluate"] --> physics
  timing["timing.progressAt"] --> progress["iteration progress"] --> evaluate
  evaluate --> interp["interpolate.mix"]
```
