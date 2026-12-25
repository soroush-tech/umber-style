# resize.ts

## What it does

`resize(fn)` tells `fn` the window's size after it changes; `resize(element, fn)` tells it the size of an
element.

## The model

- **Window.** A `resize` event queues one `read`-step function, so many events in a frame are one call,
  with `innerWidth` and `innerHeight` read at that time. It is not called at the start: the window has a
  size already, and the caller can read it.
- **Element.** A `ResizeObserver`, which already reports once per frame at most and once at the start (how
  it begins). The size is `contentRect.width` and `height`, the content box, with the element as the
  second argument, typed as the element given. One call per entry.
- The two forms share one name and are told apart by the first argument being a function.
- No window, or no `ResizeObserver` for an element: nothing is listened to. Cleanup removes the event
  listener and cancels a queued call, or disconnects the observer.

```mermaid
flowchart TD
  r["resize(first, second)"] --> w{"a function?"}
  w -->|yes| ev["window resize event"] --> q{"queued?"}
  q -->|no| rd["frame.read: fn(window size)"]
  w -->|no| ro["ResizeObserver on the element"] --> each["fn(content size, element) per entry"]
```
