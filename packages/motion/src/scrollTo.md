# scrollTo.ts

## What it does

`scrollTo(target, { duration, easing?, offset?, axis?, container? })` scrolls the page or a container to
a position, an element or a selector over a time, with motion's easing, and returns the controls of
`animate()`.

## The model

- **It is `animateValue` over the scroll position.** The scroll is not a `styleValue` (no CSS variable
  would read it), but `animateValue` needs only three things of a value: `get()`, `set(number)` and
  `jump()`, and a control that is told when it starts and completes. `scrollTo` hands it a small stand-in
  with those, whose `set` writes the scroll (`writeScroll`). So the easing, the timing model, `pause`,
  `time`, `speed`, `complete`, `stop` and `finished` are the ones of `animate()`, with no second
  implementation to drift. The keyframes are `[from, to]`, read when the call is made.
- **The target is worked out once, at the call**: a number as it is; an element (or the first match of a
  selector, inside the container when there is one) at `scroll + edge - container edge`. `offset` is
  added, and the result is held between 0 and the furthest the scroller can scroll. A layout that moves
  during the scroll is not followed.
- **The visitor wins.** While the animation is active the scroller listens (passively) for `wheel`,
  `touchstart`, `pointerdown` and `keydown`; any of them calls the stopper of the animation, which is
  `stop()`: the scroll stays where it is, `finished` resolves and nothing completes. Chosen because a
  smooth scroll that fights a wheel is the worst thing it can do; `keydown` is any key, not only those that
  scroll, which is the simple end of the choice. The listeners are removed when the animation ends, is
  stopped or completes, and added again by `play()`.
- **Reduced motion jumps.** `prefers-reduced-motion: reduce` at the call writes the target at once and
  returns finished controls.
- **A server** returns finished controls; the duration is still checked first.
- **Written in the `update` step**, with the other value animations, once per frame.

```mermaid
flowchart TD
  call0["scrollTo(target, options)"] --> dur{"duration valid?"}
  dur -->|no| err["RangeError"]
  dur -->|yes| win{"window?"}
  win -->|no| fin["finished controls"]
  win -->|yes| pos["from = scroll; to = clamp(target + offset)"]
  pos --> rm{"reduced motion?"}
  rm -->|yes| jump["write to, finished controls"]
  rm -->|no| av["animateValue over a stand-in whose set writes the scroll"]
  av --> inp["listen: wheel, touchstart, pointerdown, keydown"]
  inp -->|any| halt["stop(): stays where it is, finished resolves"]
  av -->|arrives| comp["complete: listeners removed"]
```
