# pointerValue.ts

## What it does

`pointerValue({ element?, axis? })` is a `styleValue` from 0 to 1 for where the pointer is within a
box. It is a driver: it is meant to be given to `scrub` or `mapValue`.

## The model

- **One listener, on the window.** `pointermove` on the window keeps tracking when the pointer leaves
  the element, and the value is then held at 0 or 1. A listener on the element would stop and leave the
  value at the last edge it saw.
- **The event only records, the frame measures.** The handler stores the coordinate on the axis and asks
  for one `read` function; that measures the box (`getBoundingClientRect`, or the window's inner size)
  and asks for the `render` function that sets the value. A hundred moves in a frame are one measure and
  one write, and the measure never comes after a write of the same frame. The write is `isImmediate`, so
  it runs in the frame that measured.
- **The first value is 0.5, and a box with no size gives 0.5.** The middle is the one answer that is
  not wrong for a pointer that has not moved, on a server (no window: nothing is listened to, the value
  stays) and for a box that is hidden (division by zero).
- **No reduced-motion switch.** A pointer moves the page only as the style that reads the value says;
  the `reduce` block of the `scrub`ed effect is what honours the query.
- **`destroy()`** removes the listener, cancels both frame functions and then destroys the value.

```mermaid
flowchart TD
  mv["pointermove (window)"] --> rec["store the coordinate"]
  rec --> q{"a measure asked for?"}
  q -->|yes| done["nothing more"]
  q -->|no| rd["frame.read: measure"]
  rd --> box{"size > 0?"}
  box -->|yes| fr["fraction = clamp 0..1 of (coordinate - start) / size"]
  box -->|no| mid["fraction = 0.5"]
  fr --> rn["frame.render: value.set"]
  mid --> rn
```
