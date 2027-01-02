# nativeScroll.ts

## What it does

The scroll hooks of `@umber-style/motion/react-native`: `useScrollProgress` (what a scroll view tells),
`useInView` (whether an element is in view of it, and the props that put that in a style) and
`useTimelineProgress` (the progress of an animation over a `scroll()` or `view()` timeline).

## The model

- **One scroll view, given by hand.** `useScrollProgress()` returns `ref` and `onScroll` for an animated
  scroll view, and `offset` and `progress` as shared values the scroll events set. The other hooks take the
  returned object as `scroll`; there is no context, so what follows what is in the code. A hook with no
  `scroll` takes the window for the scrollport.
- **The element is measured when it lays out, not when it scrolls.** `useSubject` bumps a counter in
  `onLayout`; a reaction on that counter measures the element and the scroll view on the UI thread
  (`measure`) and keeps the element's place in the scrolled content (its place in the scrollport plus the
  offset at that moment). After that the place in the scrollport is `content place - offset`, a derived
  value, so a scroll frame reads two numbers and measures nothing. The cost of that: an element that moves
  with no layout (a transform, an ancestor moved by animation) is told wrong until its next layout.
- **A worklet names `ref`, `offset` or `progress`, never `scroll`.** It holds each variable it names as a whole,
  and `scroll` has the handler in it, which cannot be copied to the UI thread: the library warned in development
  (#462). The hooks take what they need out of it in the render.
- **`useInView` makes state, because a style on React Native is a render.** The in-view reaction runs on
  the UI thread and, when the answer changes, calls `scheduleOnRN` to set state. `props` has
  `data-umber-in-view` while the element is in view, or, without `repeat`, from the first time it was:
  the React Native binding reads that prop as the state `&[data-umber-in-view]` of `on('enter')`
  (`packages/react-native/src/state/conditions.md`). With `repeat` it goes when the element leaves, and
  `on('enter', effect, { repeat: true })` starts the animation again on the next entry.
- **`useTimelineProgress` has no state.** It returns a derived value that a style takes as it is. A
  `scroll()` is `readScrollProgress` of the scroll view's share; a `view()` is `readViewProgress` of the
  element's place, and 0 until the element is measured (before that the scrollport has no length).
  A timeline that is not one of the two (a named one) throws a `TypeError`: named timelines run on the web
  only.
- **The animation is not run by the library here.** A style's `animationTimeline` stays web only on React
  Native; the progress is a value, and what moves with it (opacity, a transform, a length) is a style that
  takes the value, which is how the library runs anything driven by a gesture.

```mermaid
flowchart TD
  scroll["useScrollProgress: onScroll sets offset, viewport, content"] --> share["progress = readScrollShare"]
  layout["onLayout"] --> counter["layouts + 1"] --> reaction["reaction: measure element and scroll view"] --> edges["edges: place in content, size, viewport"]
  edges --> start["start = place - offset (derived)"]
  scroll --> start
  start --> inview["useInView: readIsInView reaction"] --> state["scheduleOnRN: isInView, hasEntered"] --> props["data-umber-in-view"]
  start --> viewp["useTimelineProgress view(): readViewProgress"]
  share --> scrollp["useTimelineProgress scroll(): readScrollProgress"]
```
