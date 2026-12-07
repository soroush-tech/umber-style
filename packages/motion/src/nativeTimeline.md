# nativeTimeline.ts

## What it does

The geometry of scroll-driven motion on React Native, as functions of numbers: what `scroll()` and
`view()` text says, a range read as shares of named ranges, the progress of an animation over a scroll
timeline or a view timeline, and whether an element is in view. Nothing here touches a platform. The
functions that run on the UI thread (`readScrollProgress`, `readViewProgress`, `readAxisEdges`,
`readIsInView`, `readScrollShare`) carry the `'worklet'` directive and use only their arguments; the
others run once, on the JavaScript thread.

## The model

Everything is measured in **the scrollport**, along one axis, from the start of the scrollport:

- `viewport`: the scrollport's length; `size`: the subject's; `start`: where the subject's start edge is
  (negative when it is above the scrollport, so it falls as the user scrolls on).
- **A view timeline** is the way of the subject's start edge from where it enters to where it leaves.
  `cover` runs from `start = viewport` (the start edge at the end of the scrollport) to `start = -size`
  (the end edge at the start of it). `entry` is the first part (`start` from `viewport` to `viewport -
  size`), `exit` the last (from `0` to `-size`), `contain` the time the subject is all inside (from
  `viewport - size` to `0`). A percentage after a name is the share of that name's way; a bare
  percentage is a share of `cover`; `normal` is 0% for a start and 100% for an end.
- **A scroll timeline** has only its whole: the share of the scrollable length that is scrolled. A named
  range has no meaning on it, so `cover 25%` is read as `25%`.
- **The progress** of the animation is where the position is between the range's two ends, kept to 0..1
  (a range of no length jumps from 0 to 1).
- **In view** is the same line: some of the subject inside the scrollport grown by `margin` (an edge that
  only touches is outside), all of it, or a share of its length.

What is not here, on purpose: the axis of a timeline's text, its source (`nearest`, `root`, `self`) and
the inset of `view()` are not read (the scroll view the hook is given has its own axis, and there is one),
and `entry-crossing` and `exit-crossing` are `entry` and `exit`, which differs only for a subject longer
than the scrollport.

```mermaid
flowchart TD
  text["scroll() / view() text"] --> kind["readNativeTimeline: kind, or undefined for a named timeline"]
  range["AnimationRange"] --> read["readNativeRange: shares of named ranges"]
  box["measure of subject and scroller"] --> edges["readAxisEdges: start, size, viewport along the axis"]
  edges --> view["readViewProgress: edge of the range ends, clamp"]
  edges --> inview["readIsInView: some, all or a share"]
  offset["offset, content, viewport"] --> share["readScrollShare: 0..1"]
  share --> scroll["readScrollProgress: clamp over the range"]
  read --> view
  read --> scroll
```
