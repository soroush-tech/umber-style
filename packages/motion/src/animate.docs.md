# animate()

For what a class cannot say: a value that JavaScript steers, an animation you can pause or seek, a sequence across several targets.

## API

| Name      | What it is                                           |
| --------- | ---------------------------------------------------- |
| `animate` | A value, an element or a sequence, run with controls |

```text
animate(value, to, { duration, delay?, easing?, iterations?, direction?, endDelay?, fill?, offsets? }): AnimateControls
animate(element, keyframes, { duration, delay?, easing?, iterations?, direction?, endDelay?, fill? }): AnimateControls
animate(sequence, { delay? }?): AnimateControls
```

`animate()` is for what a class cannot say: a value that JavaScript steers, an animation you can pause or seek, a sequence across several targets. Where CSS can say it, use `animation()` or `transition()`. It returns the same controls for a value, an element and a sequence.

| Option       | What it is                                                                     | Default    |
| ------------ | ------------------------------------------------------------------------------ | ---------- |
| `duration`   | One iteration, in milliseconds, 0 or more                                      | required   |
| `delay`      | Milliseconds before the first iteration; negative starts part-way in           | 0          |
| `endDelay`   | Milliseconds after the last iteration                                          | 0          |
| `easing`     | The easing of each iteration: a description or CSS text                        | `linear`   |
| `iterations` | 0 or more; `Infinity` never ends                                               | 1          |
| `direction`  | `normal`, `reverse`, `alternate` or `alternate-reverse`                        | `normal`   |
| `fill`       | Whether it applies outside its interval (below)                                | none given |
| `offsets`    | A value only: the place of each keyframe, 0 to 1, not decreasing, one for each | even       |

**A value.** `animate(value, to, options)` animates a `styleValue` (or a derived value) on the frame loop, with the easing of this package and the timing model of `progressAt`. `to` is one target, which starts from where the value is, or keyframes, the first of which is the start. Times are milliseconds. Numbers, percentages and text all work: text is mixed as `mix` does. The animation goes through the control of the value, so `isAnimating()`, `animationStart` and `animationComplete` work, and a new `animate` or a `jump` on the same value stops the old one with no completion. A value always keeps its end; `fill: 'backwards'` or `'both'` also sets the first keyframe during the delay.

**An element.** `animate(element, keyframes, options)` runs the browser's `element.animate(keyframes, timing)`: the options are milliseconds, and an easing value (a CSS string) or a description goes into `easing`. It never calls `commitStyles()` and writes no `style` attribute, so when it ends the element goes back to what its class says; `fill` is passed only when you give it, so the browser's own default holds. Where there is no `element.animate` (a server, an old test DOM) it does nothing and returns controls that are already finished.

**Controls.** `play()`, `pause()`, `stop()` (cancels, with no completion: a value stays where it is, an element goes back to its class), `complete()` (jumps to the end), `time` (milliseconds on its own clock, delay included; get and set), `speed` (get and set; negative runs backwards) and `finished`. `finished` resolves the first time the animation completes or is stopped, and it never rejects, so `await controls.finished` needs no `catch`; `animationComplete` of a value tells a completion from a stop. There is no `then`: the controls are not awaited by accident. `complete()` of an animation that never ends (`iterations: Infinity`) is a `RangeError`.

**A sequence.** `animate([...], { delay })` takes segments `[target, keyframes, { at, duration, ... }]` and labels (strings). `at` places a segment: a number is milliseconds from the start; `'+200'` and `'-100'` are from the end of the segment before; `'<'` is with its start; any other string is a label. With no `at` a segment starts when the one before ends. A string in the array defines a label at the end of the segment before. `delay` (default 0) is added to the start of every segment. Each segment compiles to a plain delay (its start plus its own delay), so what runs equals what was declared, and one set of controls acts on all of them: `finished` resolves when every segment has. Everything is checked before the first segment starts.

**What it throws.** A `RangeError` for a `duration`, `delay`, `endDelay` or `iterations` that is not valid, `offsets` that are not as above, fewer than two keyframes, a `time` or `speed` that is not finite, and a segment that starts before 0. A `TypeError` for no options, an easing that is not one, keyframes the value cannot take (text that cannot be mixed, at the call), an unknown label and a segment that is not `[target, keyframes, options]`.

Types: `AnimatableValue`, `AnimateControls`, `AnimateElementKeyframes`, `AnimateOptions`, `AnimateValueOptions`, `AnimateValueTarget`, `SequenceAt`, `SequenceOptions`, `SequenceSegment`, `SequenceSegmentOptions`.

## Examples

A value animated to a target, through keyframes, and as mixed text:

```ts
const x = styleValue(0, { unit: 'px', cache })
animate(x, 100, { duration: 300, easing: 'ease-out' }) // from where it is, to 100
animate(x, [0, 100, 40], { duration: 600, offsets: [0, 0.3, 1] }) // the first keyframe is the start

const tint = styleValue('#000000', { cache })
animate(tint, '#ffffff', { duration: 400, delay: 100 }) // text is mixed: colours in Oklab
```

An element faded in by the browser:

```ts
const fade = animate(element, [{ opacity: 0 }, { opacity: 1 }], {
  duration: 300,
  easing: easeOut,
})
// element.animate(keyframes, { duration: 300, easing: 'cubic-bezier(0, 0, 0.58, 1)' }):
// no commitStyles() and no style attribute: the class of the element decides what stays
```

The controls of a run, from pause to its end:

```ts
const run = animate(x, 100, { duration: 1000 })
run.pause()
run.time = 500 // milliseconds on its own clock, delay included
run.speed = 2
run.play()
run.complete() // jumps to the end, as a completion
await run.finished // resolves on completion and on stop(), and never rejects
```

A sequence across a title, two values and a subtitle:

```ts
const intro = animate([
  [title, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }],
  [x, 100, { duration: 400, at: '-100' }], // 100 ms before the title ends
  'settled', // a label at the end of the segment before
  [subtitle, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, at: 'settled' }],
  [y, 50, { duration: 300, at: '<' }], // with the start of the segment before
])
```

## Limits

- `animate()` on a value runs on the frame loop, so where there are no frames (a server) it does nothing and returns controls that are done; on an element it needs `element.animate`. It was checked with a manual clock in jsdom and, for an element and a value, in Chromium (`packages/motion/src/animate.browser.test.ts`); other browsers were not run. A segment of a sequence starts at its own delay, so an element in a sequence is a separate browser animation from a value's, and they share no clock; their alignment was not measured. `finished` is settled once: playing again after a stop or a completion does not settle it again. Seeking (`time`) an animation of a value that already ended stores the time and writes nothing, so it does not fight whatever drives the value now.
