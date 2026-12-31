# animation() and animations()

Run keyframes: the `animation-*` longhands of one or several animations, as a style object, with a reduced-motion block ([Reduced motion](../../../docs/motion.md#reduced-motion)).

## API

| Name         | What it is                                  |
| ------------ | ------------------------------------------- |
| `animation`  | The longhands of one animation              |
| `animations` | Several animations, joined into comma lists |

```text
animation(options: AnimationOptions): AnimationStyle
animations(list: AnimationStyle[]): AnimationStyle
```

`animation()` returns the `animation-*` longhands of one animation as a style object, in the order the design studio writes them. `animationComposition` is written only when it is not `replace`.

| Option        | What it is                                                                 | Default                             |
| ------------- | -------------------------------------------------------------------------- | ----------------------------------- |
| `keyframes`   | The name `keyframes()` returned                                            | required                            |
| `duration`    | Milliseconds; a token or `'0.4s'` is written as it is                      | required on the document's timeline |
| `easing`      | The easing of each keyframe                                                | `linear`                            |
| `delay`       | The delay                                                                  | 0                                   |
| `iterations`  | A number or `'infinite'`                                                   | 1                                   |
| `direction`   | `normal`, `reverse`, `alternate` or `alternate-reverse`                    | `normal`                            |
| `fill`        | `none`, `forwards`, `backwards` or `both`                                  | `none`                              |
| `composition` | `replace`, `add` or `accumulate`                                           | `replace`                           |
| `timeline`    | A [timeline](scroll.docs.md#timelines)                                     | `auto`, the document's timeline     |
| `range`       | `{ start, end }` of the timeline                                           | `normal` to `normal`                |
| `reduce`      | `end` or `none` ([Reduced motion](../../../docs/motion.md#reduced-motion)) | `end`                               |

The defaults are the studio's.

- **`easing` is the default easing of each keyframe**, not a curve over the whole effect: CSS has no effect-wide easing, and the `easing` of a keyframe block wins over it.
- **The duration is required on the document's timeline**, and a call without it is a type error (and a `TypeError` in plain JavaScript). On `scroll()`, `view()` or a named timeline, the timeline sets the pace, so the duration defaults to `auto`.
- A timeline name or a range that CSS would not take throws a `TypeError`.
- `iterations: Infinity` is written as `infinite`. A count that is negative or `NaN` throws a `RangeError`; zero and a count that is not whole are written as given.

### `animations()`

`animations()` joins several into the comma lists CSS takes for more than one animation. When one has a composition and another does not, the other counts as `replace`, so the lists stay the same length. It returns one style, as `animation()` does.

It takes what `animation()` or `animations()` returned. An [`on('enter')`](on.docs.md#enter) result is refused, by the types and with a `TypeError`, since its trigger would be lost: to start several animations when the element comes into view, give the list to the trigger, `on('enter', animations([a, b]), options)`, and one trigger covers them all. One animation on load and another on enter on the same element cannot be written.

A longhand written over the result replaces its whole list, and CSS repeats a list shorter than the list of names, so one `animationDelay` after `animations()` applies to every animation, and the delays of the parts are gone.

### Two animations that move one element

Two rules, or two animations, that both set `transform` do not add up: the later one replaces the earlier. There are two ways to have both.

**Add the later one to the one under it.** `composition: 'add'` appends the `transform` of an animation to what is under it.

`animations()` writes `replace` for an animation with no composition beside one that has it, so the list has one item for each animation: `animation-composition:replace, add`. The first one, being `replace`, still replaces a `transform` of the element's own style.

The transforms apply in the order of the list, and for most pairs the order changes the result: `skewX()` then `translateY()` moves the element sideways as well as down, and `translateY()` then `skewX()` moves it down only. (`skewX()` and `translateX()` are a pair that gives the same result either way.)

**Use properties of their own.** `translate`, `rotate` and `scale` are properties apart from `transform`, so two animations that set different ones do not meet, and neither needs a composition. The order of the list does not set the order of these: CSS applies `translate`, then `rotate`, then `scale`, then `transform`. There is no such property for a skew, so a skew goes through `transform`, and two animations that both need it use `composition: 'add'`.

Limits of both:

- The CSS that is written is checked, in a unit test. That a browser composes it, and the order it applies it in, is not: the browser tier of this package has no test of composition.
- React Native has no composition: [React Native](../../../docs/react-native.md#what-runs-on-both-platforms) lists `animation-composition` as web-only, and the `composition` of a keyframe block is ignored with a development warning. `translate`, `rotate` and `scale` are not properties the animation library animates there, so a step drops them with a development warning; write them inside `transform`.

Types: `AnimationComposition`, `AnimationDirection`, `AnimationFill`, `AnimationOptions`, `AnimationStyle`, `ReducedAnimationStyle`, `ReduceMotion`, `MotionTime`, `WebNested`, `WebProperties`, `WebStyleObject`.

## Examples

One animation, with the easing of each keyframe and a fill:

```ts
const appear = animation({
  keyframes: fade, // the name keyframes() returned
  duration: 400, // milliseconds; a token or '0.4s' is written as it is
  easing: easeOut, // the default easing of each keyframe
  fill: 'both',
})
```

The text it writes, where `&` stands for the class the engine makes:

```text
@keyframes fade-1acbpvw{0%{opacity:0;}100%{opacity:1;}}
&{animation-name:fade-1acbpvw;animation-duration:400ms;animation-timing-function:cubic-bezier(0, 0, 0.58, 1);animation-delay:0ms;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:both;animation-timeline:auto;animation-range-start:normal;animation-range-end:normal;}
@media (prefers-reduced-motion: reduce){&{animation-duration:0s;animation-delay:0s;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:both;animation-timeline:auto;}}
```

Two animations joined, each longhand a comma list:

```ts
const both = animations([appear, animation({ keyframes: fade, duration: 'var(--d)', delay: 100 })])
// each longhand becomes a comma list: animationName 'fade-1acbpvw, fade-1acbpvw'
```

A longhand written over the result, which applies to both:

```ts
const late = { ...both, animationDelay: 200 } // both animations start after 200ms
```

### Two animations that move one element

A skew and a move, each with its own duration and easing, where the move is added to the transform under it so both show:

```ts
const lean = keyframes(
  { from: { transform: 'skewX(0deg)' }, to: { transform: 'skewX(15deg)' } },
  { label: 'lean' }
)
const drop = keyframes(
  { from: { transform: 'translateY(0px)' }, to: { transform: 'translateY(50px)' } },
  { label: 'drop' }
)
const leanAndDrop = animations([
  animation({ keyframes: lean, duration: 400, easing: easeOut }),
  // Appended to the transform under it, the skew, and not written over it.
  animation({ keyframes: drop, duration: 900, easing: easeInOut, composition: 'add' }),
])
```

The text it writes, with `skewX()` applied first and then `translateY()`:

```text
@keyframes lean-dr2pkg{0%{transform:skewX(0deg);}100%{transform:skewX(15deg);}}
@keyframes drop-13htow8{0%{transform:translateY(0px);}100%{transform:translateY(50px);}}
&{animation-name:lean-dr2pkg, drop-13htow8;animation-duration:400ms, 900ms;animation-timing-function:cubic-bezier(0, 0, 0.58, 1), cubic-bezier(0.42, 0, 0.58, 1);animation-delay:0ms, 0ms;animation-iteration-count:1, 1;animation-direction:normal, normal;animation-fill-mode:none, none;animation-timeline:auto, auto;animation-range-start:normal, normal;animation-range-end:normal, normal;animation-composition:replace, add;}
@media (prefers-reduced-motion: reduce){&{animation-name:none, none;}}
```

A move and a turn over properties of their own, with no composition:

```ts
const shift = keyframes(
  { from: { translate: '0px 0px' }, to: { translate: '0px 50px' } },
  { label: 'shift' }
)
const turning = keyframes(
  { from: { rotate: '0deg' }, to: { rotate: '90deg' } },
  { label: 'turning' }
)
const shiftAndTurn = animations([
  animation({ keyframes: shift, duration: 900, easing: easeInOut }),
  animation({ keyframes: turning, duration: 400, easing: easeOut }),
])
```

The text it writes:

```text
@keyframes shift-1y8ovca{0%{translate:0px 0px;}100%{translate:0px 50px;}}
@keyframes turning-15i9957{0%{rotate:0deg;}100%{rotate:90deg;}}
&{animation-name:shift-1y8ovca, turning-15i9957;animation-duration:900ms, 400ms;animation-timing-function:cubic-bezier(0.42, 0, 0.58, 1), cubic-bezier(0, 0, 0.58, 1);animation-delay:0ms, 0ms;animation-iteration-count:1, 1;animation-direction:normal, normal;animation-fill-mode:none, none;animation-timeline:auto, auto;animation-range-start:normal, normal;animation-range-end:normal, normal;}
@media (prefers-reduced-motion: reduce){&{animation-name:none, none;}}
```

## Limits

- Not here, because CSS cannot hold them: the end delay, the start of an iteration, the playback rate and tangents of an effect. `progressAt` takes them, but `animation()` does not write them.
- The reduced-motion block of `animation()` is worked out from its options: a `fill`, count or direction written over the result (`{ ...animation(...), animationFillMode: 'both' }`) does not change it, and a delay that a function of props writes in a later class wins over its `0s` ([Reduced motion](../../../docs/motion.md#reduced-motion)). One `animationDelay` written over `animations()` applies to every animation, in place of the delays of the parts. Which keyframe each case lands on is checked in the CSS that is written, not in a browser. Two animations joined with `composition` were not run in a browser ([Two animations that move one element](#two-animations-that-move-one-element)).
