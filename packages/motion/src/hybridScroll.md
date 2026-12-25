# hybridScroll.ts

## What it does

The scroll hooks of `@umber-style/motion/react-hybrid` for the web: `useScrollProgress` and
`useTimelineProgress`, in JavaScript. React Native has them on the UI thread (`nativeScroll.ts`); here the
same shapes come from the scroll container's own events.

It has no `'use client'` of its own: it is a chunk of the entry `react-hybrid.ts`, which has it.

## The model

- **`useWebScrollProgress`.** A callback ref puts the container in state (the other hooks need to know when
  it appears), and `onScroll` reads the numbers of the event's `currentTarget` (offset, content, viewport,
  along the axis), then asks for one frame. In the frame it writes two hosted values, `offset` and
  `progress` (the share, `readScrollShare`), and calls the listeners of the scroll. Any number of events
  before the frame is one write. The frame is cancelled on unmount.
- **`useWebTimelineProgress`.** The timeline text is read by `readNativeTimeline`; a named timeline is a
  `TypeError`. The arithmetic is the pure helpers of `nativeTimeline.ts`, which know no React Native:
  `readScrollProgress` for `scroll()`, and for `view()` `readAxisEdges` and `readViewProgress`, fed by
  `getBoundingClientRect` of the element and of the container (the window when there is none). It
  subscribes to the scroll's listeners, so it recomputes in the frame of each scroll write, and once when
  the element appears.
- **Set-up of `view()` reads no layout** (#328). A measurement in the mount effect would make the browser
  lay the page out inside the mount's task. The first one is in the `read` step of the frame loop
  (`frame.ts`) and its write in the `render` step of the same frame, so several elements that mount
  together are measured in one layout. Until that frame the value holds what it held: 0 at first, and
  after a change of the range or of the element, the last progress. A cleanup before the frame cancels the
  read. `scroll()` reads no layout, so it is set at once.
- **The cost.** This is main-thread work where `animation-timeline` is free: the docs send a page for the web
  only to `scroll()` and `view()` in a style.

```mermaid
flowchart TD
  event["scroll event"] --> read["read offset, content, viewport"]
  read --> frame["one frame"]
  frame --> write["offset.set, progress.set"]
  write --> listeners["listeners"]
  listeners --> timeline["timeline: scroll() or view() box, then progress.set"]
  setup["timeline set up: element, range or container"] --> kind{"which timeline?"}
  kind -->|"scroll()"| now["progress.set at once"]
  kind -->|"view()"| readStep["frame.read: measure the boxes"]
  readStep --> renderStep["frame.render: progress.set"]
```
