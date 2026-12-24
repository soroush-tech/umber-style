# react-hybrid.ts

Entry: `@umber-style/motion/react-hybrid`, the default condition (the web). Starts with `'use client'`, as
`react.ts` does: every hook in it needs the client.

## What it does

The web implementation of the hybrid hooks (`react-hybrid.types.ts` says what they are). Each is an adapter
over `react.ts` (`useMotionValue`, `useSpringValue`, `useTransformValue`, `useAnimate`, `useToggle`) or
over `inView` and `hybridScroll.ts` (`useInView`, `useScrollProgress`, `useTimelineProgress`).
`useLayoutTransition` is that of `react-hybrid-layout.ts`, re-exported: it gives one frozen empty object.
It imports nothing of React Native.

## The model

- **Thin adapters.** A hybrid value is the style value of the web typed as `HybridValue`; the hybrid
  options are the subset the web hook takes (`{ stiffness, damping, mass }`, no `unit` or `cache`).
- **`useAnimate` is the scoped `animate` aimed at a value.** It returns `{ stop, finished }` and nothing
  else, and keeps the stop-on-unmount of `react.ts`.
- **`useInView` has no ref argument.** A callback ref puts the element in state, so the effect that listens
  (`inView`, with `margin` as `'<n>px'` and the root of `scroll`) runs when the element appears. `props`
  has the ref, and `data-umber-in-view` once the element has been in view (`repeat: false`) or while it is
  (`repeat: true`), as the native props do, so `on('enter')` styles read alike. With a `scroll` whose
  container is not rendered yet it listens to nothing.
- **`useLayoutTransition` gives no props.** A size that pushes content animates by the `transition` of its
  style on the web, so there is nothing to put on the element, and the options are not read.
- **A development warning for a transform with no `'worklet'` directive.** The web does not need it and
  React Native does, so a source that works here fails on a device. It reads `String(compute)` of the first
  render once the component mounts, and warns once for the page. The gate is written out in front of `isDevelopment()` so a
  bundler drops it in production. The rule `hybrid-transform` of `@umber-style/eslint-plugin` reports the
  same and fixes it.

```mermaid
flowchart TD
  hooks["hybrid hook"] --> kind{"which?"}
  kind -->|"value, spring, transform, animate, toggle"| react["react.ts hook, typed as the hybrid shape"]
  kind -->|"transform"| warn["development: warn once if compute has no 'worklet'"]
  kind -->|inView| observer["callback ref, inView(element, margin px, scroll root)"]
  kind -->|"scroll, timeline"| scroll["hybridScroll.ts"]
  kind -->|layout| none["one frozen {}"]
  observer --> props["props: ref, data-umber-in-view"]
```
