# inViewElement.ts

## What it does

`inView(element, enter, { root?, margin?, amount? })` calls `enter` when an element comes into view and the
function it returned when it goes out. It is the listener for your own code; `inView.ts` is the observer
behind the `on('enter')` trigger, which sets an attribute and has no function to call. The two do not
share state.

## The model

- **One observer for one set of options.** `shared` maps a key (`root id | margin | threshold`) to an
  `IntersectionObserver` and, for each element it watches, the set of handlers. A root is numbered with a
  `WeakMap` (the viewport is 0). The last handler of the last element disconnects the observer and
  forgets the key, so nothing is held after the cleanups ran.
- **`amount` is the threshold.** `'some'` is 0, `'all'` is 1, a number is itself (outside 0 to 1 is a
  `RangeError`). An element is in view when `isIntersecting` and its ratio is at least the threshold:
  the browser notifies on crossing a threshold, and its first report can be an intersection below it.
- **Enter and leave run on changes of state**, tracked per call (`isInside`), so a report that repeats
  the state calls nothing. Each entry calls `enter` again: there is no "once" mode; the owner calls the
  cleanup when it wants one.
- **Cleanup** removes the handler, and does not call the leave function of an element in view.
- **A margin of the viewport does not reach out of an iframe**; use a scroller as `root` there (the
  browser tests do).
- No window or no `IntersectionObserver`: it listens to nothing. The check follows the validation of
  `amount`, so a wrong amount is an error on a server too.
- **The type of the element** is that of the one given: `InViewEnter<Target>` takes it as a parameter
  (`Element` by default).

```mermaid
flowchart TD
  c["inView(element, enter, options)"] --> a{"amount ok?"}
  a -->|no| e["RangeError"]
  a -->|yes| w{"window and IntersectionObserver?"}
  w -->|no| n["noop"]
  w -->|yes| k["find or make the observer for root, margin, threshold"]
  k --> o["observe the element, add the handler"]
  o --> en["an entry"] --> v{"intersecting and ratio >= threshold?"}
  v -->|"changed to yes"| ent["enter(element, entry)"]
  v -->|"changed to no"| lv["the returned leave(entry)"]
```
