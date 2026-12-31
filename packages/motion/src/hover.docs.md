# Listeners

A listener runs your function when the page does something to an element, and returns a cleanup.

## API

| Name                   | What it is                     |
| ---------------------- | ------------------------------ |
| `hover`, `press`       | The pointer and a press        |
| `inView`               | Coming into view and going out |
| `scrollInfo`, `resize` | The scroll and the size        |

```text
hover(element, start): () => void
press(element, start, { hold?, count? }?): () => void
inView(element, enter, { root?, margin?, amount? }?): () => void
scrollInfo(fn, { container? }?): () => void
resize(fn): () => void
resize(element, fn): () => void
```

Each returns its cleanup. The element that the functions of `hover`, `press`, `inView` and `resize` receive has the type of the element you give: with a `HTMLDivElement`, `element.dataset` is typed. Where there is no window (a server) each listens to nothing.

**`hover(element, start)`** calls `start(element, event)` when a mouse or a pen enters the element, and the function it returns, if any, when it leaves. A touch pointer is ignored: a tap is not a hover. It throws nothing.

**`press(element, start, { hold?, count? })`** calls `start(element, event)` when the element is pressed, and the function it returns, if any, as `end(element, event, { isCancelled })` when the press ends. A press is the primary pointer going down on the element, or Enter or Space going down while the element has focus (a held key that repeats is one press). A pointer press ends when that pointer goes up or is cancelled, anywhere on the page, and `isCancelled` is true when it was released outside the element's box or cancelled by the browser; a key press ends on the key going up, and is cancelled if the element loses focus first. `hold` (default 0) is milliseconds on the frame loop: `start` waits that long, and a press released sooner calls nothing, not even `end`. `count` (default 1) is how many presses make one: with `count: 2` only the second press calls `start`, and each press must begin within 300 ms of the one before, or the count starts over. There is one press at a time. It throws a `RangeError` for a `hold` that is not a number of 0 or more and a `count` that is not a whole number from 1.

**`inView(element, enter, { root?, margin?, amount? })`** calls `enter(element, entry)` each time the element comes into view, and the function it returns, if any, each time it goes out. `amount` is how much must show: `'some'` (any part, the default), `'all'`, or a share from 0 to 1; `margin` is CSS text (`'-20% 0px'`, default `'0px'`) that shrinks or grows the box of `root` (the viewport by default). Elements with the same `root`, `margin` and `amount` share one `IntersectionObserver`. It is not the observer behind `on('enter')`, which has no function to call. It throws a `RangeError` for another `amount`, and does nothing where there is no `IntersectionObserver`.

**`scrollInfo(fn, { container? })`** calls `fn({ x, y, time })` once per frame while the page (the default, or `container`) scrolls, and once more in the frame where it is seen at rest. Each of `x` and `y` is `{ current, progress, scrollLength, velocity }`: the position and the furthest it can scroll in pixels, the share from 0 to 1 (0 where there is nothing to scroll) and the velocity in pixels per second. It reads in the `read` step, and a page at rest costs no frame. It throws nothing.

**`resize(fn)`** calls `fn({ width, height })` with the window's inner size, once per frame after it resizes. **`resize(element, fn)`** uses a `ResizeObserver` and calls `fn({ width, height }, element)` with the content size, once when it starts and on each change. It throws nothing, and does nothing where there is no `ResizeObserver`.

Types: `HoverEnd`, `HoverStart`, `InViewAmount`, `InViewEnter`, `InViewLeave`, `InViewOptions`, `PressEnd`, `PressEndInfo`, `PressEvent`, `PressOptions`, `PressStart`, `ResizeInfo`, `ScrollAxisInfo`, `ScrollInfo`, `ScrollInfoOptions`.

## Examples

A hover, and a press that starts after it is held:

```ts
const stopHover = hover(card, () => {
  seen.push('hover')
  return () => seen.push('unhover')
})
const stopPress = press(
  card,
  () => {
    seen.push('press')
    return (_element, _event, { isCancelled }) => seen.push(isCancelled ? 'cancel' : 'release')
  },
  { hold: 200 } // starts after 200 ms of holding; { count: 2 } is a double press
)
```

A section in view, the scroll of the page and the size of the section:

```ts
const stopView = inView(
  section,
  () => {
    seen.push('in')
    return () => seen.push('out')
  },
  { amount: 0.5, margin: '-10% 0px' }
)
const stopScroll = scrollInfo(({ y }) => seen.push(`${Math.round(y.progress * 100)}%`))
const stopSize = resize(section, ({ width }) => seen.push(`${width}px`))
```

## Limits

- The effects and listeners were checked with a manual clock in jsdom, with stand-ins for `IntersectionObserver` and `ResizeObserver`, and in Chromium for `inView` with a margin and an amount, `press` with a hold and `attrEffect` (`packages/motion/src/inViewElement.browser.test.ts`, `press.browser.test.ts` and `attrEffect.browser.test.ts`); other browsers were not run. A cleanup stops listening and does not call the end or leave function of a hover, press or view in progress. `press` tells a release outside from one inside by the pointer's position against the element's box, so a rotated or rounded element counts by its bounding box; a key press needs an element that can take focus, and it does not stop the page scrolling on Space. `inView` with `amount: 'all'` never fires for an element larger than its root; an `IntersectionObserver` in an iframe measures against the top page's viewport, so use a scroller as `root` there. `scrollInfo` reads the page or one container, on both axes at once, and its velocity is the change between frames, not smoothed.
