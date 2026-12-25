# hover.ts

## What it does

`hover(element, start)` calls `start` when a pointer that hovers enters the element, and the function it
returned when the pointer leaves.

## The model

- **`pointerenter` and `pointerleave`**, which do not bubble: moving between children of the element is
  not a leave. They are listened to on the element itself.
- **Touch is not a hover.** A touch pointer fires `pointerenter` at a tap; both events with
  `pointerType: 'touch'` are ignored, so the end function is never called for a hover that did not start.
- **One hover at a time**: an enter while hovering does nothing (a second mouse or a pen).
- **Cleanup** removes the listeners and does not call the end function of a hover in progress: it would
  run code after the owner said it is done. A scope that ends while hovering leaves the hover's changes
  where they are.
- Where there is no window, nothing is listened to.
- **The type of the element** is that of the one given: `HoverStart<Target>` and `HoverEnd<Target>` take
  it as a parameter (`Element` by default).

```mermaid
flowchart TD
  en["pointerenter"] --> t{"touch, or already hovering?"}
  t -->|yes| i["ignore"]
  t -->|no| s["start(element, event); keep what it returned"]
  lv["pointerleave"] --> h{"touch, or not hovering?"}
  h -->|yes| i
  h -->|no| f["call the kept end function"]
```
