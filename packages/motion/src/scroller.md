# scroller.ts

## What it does

Reads and writes the scroll of the page or of one container, on one axis. `scrollTo`, `smoothScroll`
and `scrollVelocityValue` share it, so none of them knows how the page differs from an element.

## The model

- **One argument tells the page from a container**: `container` is `undefined` for the page. The page
  is `window.scrollX/Y` and `documentElement`'s sizes; a container is `scrollLeft/Top` and its own sizes.
- **Writes are `scrollTo` with `behavior: 'instant'`.** The page's `scroll-behavior: smooth` would make
  each write of a frame start a browser glide of its own and the two would fight. `instant` bypasses it
  without changing it. Setting `scrollTop` would obey the CSS, so it is not used. No `style` attribute
  is written.
- **The furthest scroll is `scrollHeight - clientHeight`** (the page: minus `innerHeight`), never below 0,
  so a target past it is held where the browser would stop anyway and an easing does not end on a
  clamped position.
- **`readEdge`** is the distance from the viewport's top or left edge to an element's edge, which a
  caller adds to the current scroll to get a position on the page; for a container it also subtracts
  the container's own edge. The container's border is not subtracted (a limit in `packages/motion/src/scrub.docs.md`).

```mermaid
flowchart LR
  c{"container?"} -->|undefined| page["window.scrollX/Y, documentElement sizes"]
  c -->|an element| el["scrollLeft/Top, its own sizes"]
  page --> w["write: scroller.scrollTo({ top or left, behavior: instant })"]
  el --> w
```
