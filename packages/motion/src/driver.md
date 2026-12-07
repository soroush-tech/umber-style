# driver.ts

## What it does

The three small things that every driver (`pointerValue`, `scrollVelocityValue`, `scrollTo`,
`smoothScroll`) needs: whether there is a window, whether the visitor asked for less motion, and a way
to give a value a cleanup that runs with its `destroy()`. It also names `DriverAxis`.

## The model

- **A driver is gated on the window, not on frames.** On a server there is no `window`, so a driver
  returns its first value (or finished controls) and listens to nothing. `hasFrames()` is not the
  test: a manual clock makes frames exist in Node, where there is still no window to listen on.
- **Reduced motion is asked of `matchMedia`, once, when a driver starts.** A window with no `matchMedia`
  (jsdom, an old test DOM) is "no preference". A driver does not watch the query for changes.
- **`withDestroy` wraps, it does not replace.** The value keeps its own `destroy` (remove the rule, drop
  the listeners); the driver's cleanup (remove its DOM listener, cancel its frame functions) runs first,
  so nothing writes to a value that is already gone. The value is changed in place and returned, because
  a copy would be a second object that the engine does not know as a live value.

```mermaid
flowchart TD
  start["a driver starts"] --> win{"hasWindow()?"}
  win -->|no, a server| first["first value or finished controls"]
  win -->|yes| rm{"prefersReducedMotion()?"}
  rm -->|a scroll driver| calm["jump or do nothing"]
  rm -->|a value driver| run["listen, on the frame loop"]
  run --> wd["withDestroy: cleanup, then the value's destroy"]
```
