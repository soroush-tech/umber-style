# react-native.ts

## What it does

The entry `@umber-style/motion/react-native`: the hooks of motion for React Native, with the names of
`motion/react` (`useMotionValue`, `useSpringValue`, `useTransformValue`, `useInView`, `useToggle`,
`useAnimate`), two more for scrolling (`useScrollProgress`, `useTimelineProgress`) and one for a change of
layout (`useLayoutTransition`). It holds `useToggle` and re-exports the rest from `nativeValues.ts`,
`nativeScroll.ts` and `nativeLayout.ts`.

## The model

- **The values are shared values of the animation library, and a style takes them as it is.** The binding
  (`@umber-style/react-native`) renders the animated form of a component whose `style` holds one.
- **The triggers are props.** `useToggle` gives `data-on` while it is on, `useInView` gives
  `data-umber-in-view` once the element is in view; the binding reads an attribute key of a style
  (`&[data-on]`, which `on('toggle')` writes, and the one `on('enter')` writes in its `native` part) as a
  state that the prop of that name tells, and runs the block and its transition or animation through its
  driver. The entry itself imports no part of the binding: the props are the whole contract.
- **No `useCache`.** React Native has no CSS cache (#172).
- **Peers.** `react-native`, `react-native-reanimated` and `react-native-worklets`, all optional: the
  entry is the one place of this package that imports them, so an app that does not use it never loads
  them.
- **The layout hook has a subpath of its own**, `@umber-style/motion/react-native/layout`
  (`nativeLayout.ts`), which imports neither: a library that needs only it does not make an app install
  the library.
- **Two types of `layout`.** The subpath's declarations import nothing of the library, so it types `layout`
  as the opaque `NativeLayoutTransition` (#315). This entry imports the library anyway, so it gives the same
  function (no wrapper) with the library's type on `layout`, and the library's animated components take it.

```mermaid
flowchart LR
  entry["motion/react-native"] --> values["nativeValues: useMotionValue, useSpringValue, useTransformValue, useAnimate"]
  entry --> scroll["nativeScroll: useScrollProgress, useInView, useTimelineProgress"]
  entry --> layout["nativeLayout: useLayoutTransition"]
  entry --> toggle["useToggle: data-on while on"]
  layout --> binding3["binding: a marked layout prop renders the animated form"]
  toggle --> binding["binding: &[data-on] is a state of the prop data-on"]
  scroll --> binding2["binding: &[data-umber-in-view] is a state of the prop of that name"]
```
