# Drivers

A driver is JavaScript that writes one value, and CSS that does the rest.

## API

| Name                                  | What it is                                                        |
| ------------------------------------- | ----------------------------------------------------------------- |
| `scrub`                               | An animation paused and put where a value from 0 to 1 says        |
| `pointerValue`, `scrollVelocityValue` | A value of where the pointer is, and of how fast the page scrolls |
| `scrollTo`, `smoothScroll`            | A scroll to a target, and a smooth wheel scroll                   |

```text
scrub(value: StyleValue, effect: AnimationStyle | AnimationOptions): ScrubStyle
pointerValue({ element?, axis?, cache? }?): StyleValue
scrollVelocityValue({ container?, axis?, cache? }?): StyleValue
scrollTo(target: number | Element | string, { duration, easing?, offset?, axis?, container? }): AnimateControls
smoothScroll({ container?, axis?, smoothing? }?): () => void
```

A driver is JavaScript that writes one value, and CSS that does the rest. The page keeps its keyframes, its easing and its reduced-motion block in a class; a driver only moves the one CSS variable that the class reads, on the [frame loop](../../../docs/motion.md#the-frame-loop-and-stylevalue), and never writes a `style` attribute or `element.style`. Where there is no window (a server) a driver is at its first value and listens to nothing. `axis` is `'x'` or `'y'`, and `container` the scrolling element (default: the page).

**`scrub(value, effect)`** takes a `styleValue` from 0 to 1 and an `animation()` effect (or its options) and returns the style of that animation paused, with `animation-delay: calc(<value> * -<duration>)`: 0 is the first keyframe, 1 the last, and the easing of the effect applies along the way. It goes into `styled`, `css` or a sheet entry as `animation()` does. The delay is what carries the position, so the effect must run once on the document timeline, with a duration in milliseconds (a number, or `ms` or `s` text, not a token) and no delay of its own: other values are a `RangeError` (a delay, iterations other than 1, a duration of 0) or a `TypeError` (a token as the duration, a scroll or view timeline, a value that holds a percentage or text). The fill is `both`, so a value past 0..1 is held at an end. Unless the effect has `reduce: 'none'`, the style has the [reduced-motion](../../../docs/motion.md#reduced-motion) block of an animation that holds its end, whatever `fill` the effect has: a visitor who asked for less motion sees the end state.

**`pointerValue({ element?, axis? })`** is a value from 0 to 1 for where the pointer is within the box of `element` (the window by default) on `axis` (`x` by default): 0 at the start edge, 1 at the end edge, held there outside the box. It listens to `pointermove` on the window, measures in the `read` step and writes once in the `render` step, so a hundred moves in a frame are one write. It starts at 0.5, which is also its value on a server.

**`scrollVelocityValue({ container?, axis? })`** is a value of how fast the page (or `container`) scrolls, in pixels per second, negative going up; `axis` is `y` by default. Sampling starts with a `scroll` event and stops when the velocity has fallen under 1 px/s (it halves every 50 ms once the scroll has stopped), so a page at rest costs no frame. Feed it to `mapValue` to skew or stretch what moves with the scroll. It and `pointerValue` take `cache` as [`styleValue`](styleValue.docs.md) does, and throw what it throws.

**`scrollTo(target, { duration, easing?, offset?, axis?, container? })`** scrolls the page, or `container`, to a position (a number), an element or a selector, and returns the controls of `animate()`. `duration` is milliseconds, required; `easing` is as for `animate()` (`linear` by default); `offset` is added to the target (default 0); `axis` is `y` by default. It writes with `scrollTo({ behavior: 'instant' })` of the scroller, so a `scroll-behavior: smooth` of the page does not slow it, and it holds the target between 0 and the furthest the scroller can scroll, `offset` included. The visitor wins: a `wheel`, `touchstart`, `pointerdown` or `keydown` on the scroller stops the scroll where it is, as `stop()` does, and `finished` resolves. Under `prefers-reduced-motion: reduce` it jumps to the target at once and the controls are done. It throws a `RangeError` for a duration that is not a number of milliseconds of 0 or more, and a `TypeError` for a selector that matches nothing and for an easing that is not one.

**`smoothScroll({ container?, axis?, smoothing? })`** is a smooth-scroll runtime, off until you call it, and returns the function that stops it and gives native scrolling back. A wheel moves a target position and the scroll glides to it on the frame loop, covering 63% of what is left every `smoothing` milliseconds (120 by default); `axis` is `y` by default. Wheels in one glide add up, lines and pages are turned into pixels, and the target is held to the scroll's ends. It leaves to the browser what it cannot do better: touch, the keyboard, the scrollbar, anchors, `ctrl` + wheel, a wheel over a nested element that scrolls on that axis (a text area, a list), and a wheel at the end of the scroll, which passes to what holds the page. When something else moves the scroller mid-glide the glide ends, and the next wheel starts from where it is. With `prefers-reduced-motion: reduce` at the call it does nothing. It throws a `RangeError` for a `smoothing` that is not a number above 0.

Types: `DriverAxis`, `PointerValueOptions`, `ScrollTarget`, `ScrollToMotionOptions`, `ScrollVelocityValueOptions`, `ScrubStyle`, `SmoothScrollOptions`.

## Examples

An animation put where the pointer is:

```ts
const progress = pointerValue({ cache }) // 0 at the left of the window, 1 at the right
const style = scrub(progress, { keyframes: fade, duration: 600, easing: 'ease-in-out' })
// style.animationPlayState: 'paused'
// style.animationDelay: `calc(var(--...-value-m1, 0.5) * -600ms)`
```

A skew that follows how fast the page scrolls:

```ts
const velocity = scrollVelocityValue({ cache }) // pixels a second, 0 at rest
const skew = mapValue(velocity, [-2000, 2000], [-10, 10], { cache })
// a style reads `skew` as a number of degrees: { transform: `skewY(${skew}deg)` }
```

A scroll to a section of the page:

```ts
const scrolling = scrollTo('#contact', { duration: 800, easing: 'ease-in-out', offset: -80 })
// the visitor's wheel, touch, press or key takes the scroll back: scrolling.finished resolves
```

Smooth wheel scrolling turned on, and off again:

```ts
const stopSmooth = smoothScroll({ smoothing: 100 }) // off until called
// ...later: stopSmooth() gives native scrolling back
```

## Limits

- The drivers were checked with a manual clock in jsdom and in Chromium (`packages/motion/src/scrub.browser.test.ts` and `scrollTo.browser.test.ts`); other browsers were not run, and `prefers-reduced-motion: reduce` was checked in jsdom with a stand-in for `matchMedia`, not in a browser. `scrub` needs a browser that animates a negative delay of a paused animation from a variable, which Chromium does; it takes one animation, and its position is the delay, so a delay of your own or iterations other than 1 are refused. `pointerValue` and `scrollVelocityValue` read the window's coordinates and the scroll position of the page or of one container; a pointer inside an iframe or a scroll of an element you did not name is not seen. `scrollTo` takes the scroll back for the visitor on any `keydown`, not only on the keys that scroll, and measures an element against the edge of its container without the container's border. The page's `scroll-behavior` is bypassed, not changed.
- `smoothScroll` is small on purpose: it glides wheel scrolling of the page or one container and nothing else. Touch, the keyboard, the scrollbar and anchor links stay native, and a scroll they make during a glide ends the glide; a wheel with a vertical delta on the horizontal axis (or the reverse) is left native; a trackpad that already smooths its wheel is smoothed twice; the reduced-motion query is read once, at the call. It does not keep `scrollTo` and a glide from running together: start one after the other has ended.
