# press.ts

## What it does

`press(element, start, { hold?, count? })` turns a pointer going down, or Enter and Space on a focused
element, into a start function and an end function that is told whether the press was cancelled.

## The model

- **One path for both inputs.** `open(event, listenForEnd)` takes the event that began the press and a
  function that listens for how it ends and returns what stops listening. The pointer and the key differ
  only in what they listen to; hold, count and one-at-a-time are shared.
- **Pointer.** `pointerdown` on the element, primary pointer, button 0. The end is `pointerup` or
  `pointercancel` on the _window_ with the same `pointerId`, so a release anywhere ends it. `isCancelled`
  is true for `pointercancel`, and for a release whose coordinates are outside the element's
  `getBoundingClientRect`. Geometry, not `event.target`, because a touch pointer is captured by the
  element and its target is always the element.
- **Keyboard.** `keydown` of `Enter` or `Space` (`' '`) on the element itself (`event.target === element`:
  typing in a child input is not a press), not a repeat. The end is `keyup` of the same key, not cancelled,
  or `blur` of the element, cancelled. An element that cannot take focus never gets the `keydown`, so it
  has no keyboard press: `press` does not add a `tabindex`. It does not call `preventDefault`, so Space on a
  `div` still scrolls the page.
- **`hold`.** `start` is run by `delay(begin, hold)`. An end that arrives first cancels the delay and
  calls nothing, `end` included: the press never started.
- **`count`.** Each press that opens records `time.now()`; the streak grows when it is within
  `PRESS_INTERVAL` (300 ms) of the start of the one before, else it starts at 1. Only the press that makes
  the streak equal `count` calls `start` (then the streak resets); the earlier ones listen for nothing and
  return. Presses are measured down to down, so a slow release does not break a double press. 300 ms is the
  usual double-click time of desktops (their setting is 500 ms; 300 keeps a double press from catching two
  presses of a tapped control).
- **One at a time.** While a press is open (`closeSession` set) another pointer or key does not open one.
- **Cleanup** removes the listeners, cancels a hold and drops a press in progress: the end function is
  not called. It is registered with the scope.
- A `hold` that is not 0 or more and a `count` that is not a whole number from 1 are a `RangeError` when
  `press` is called. No window, no listeners.
- **The type of the element** is that of the one given: `PressStart<Target>` and `PressEnd<Target>` take
  it as a parameter (`Element` by default).

```mermaid
flowchart TD
  dn["pointerdown (primary, button 0)"] --> op
  kd["keydown Enter or Space on the element, not repeat"] --> op
  op{"a press open?"} -->|yes| ig["ignore"]
  op -->|no| st["streak: within 300 ms of the last? +1 else 1"]
  st --> c{"streak reaches count?"}
  c -->|no| wait["wait for the next press"]
  c -->|yes| h{"hold above 0?"}
  h -->|yes| dl["delay(begin, hold)"]
  h -->|no| bg["begin: start(element, event)"]
  dl --> bg
  up["pointerup, pointercancel (window), keyup, blur"] --> cl["close the press, cancel the delay"]
  cl --> s2{"started?"}
  s2 -->|yes| en["end(element, event, { isCancelled })"]
  s2 -->|no| nothing["nothing"]
```
