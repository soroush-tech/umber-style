# React Native hooks

The hooks of the package on React Native. What of the root entry runs there is in [Motion](../../../docs/motion.md#react-native).

## API

`@umber-style/motion/react-native` is the entry of the hooks, with the names of [`motion/react`](react.docs.md) over the shared values of the animation library (`react-native-reanimated` and `react-native-worklets`, optional peers, as the animated entry's are). There is no `useCache` and no hosted CSS variable: React Native has no CSS cache, so a value is a shared value made once for the component, and a style takes it as it is.

| Name                                                                     | What it gives                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `useMotionValue(initial)`                                                | A shared value, made once. A number, or a percentage as text                                                                                                                                                                                                                                                 |
| `useSpringValue(source, { stiffness, damping, mass })`                   | A shared value that follows `source` with the library's spring, which solves the same oscillator and keeps its speed when the target moves. There are no `restDelta` and `restSpeed`                                                                                                                         |
| `useTransformValue(compute)`                                             | A derived value. `compute` runs on the UI thread, so it is a worklet (`'worklet'` as its first statement)                                                                                                                                                                                                    |
| `useAnimate()`                                                           | `animate(value, to, { duration, delay, easing })`, with the web's curve: `easing` is sampled once with `evaluate` and read on the UI thread. It returns `{ stop(), finished }` and stops what it started when the component unmounts                                                                         |
| `useToggle(isOn?)`                                                       | `[isOn, toggle, props]`: `props` is `data-on` while on, so the block of `on('toggle')` applies                                                                                                                                                                                                               |
| `useScrollProgress({ axis? })`                                           | `ref` and `onScroll` for an animated scroll view, and its `offset` (pixels) and `progress` (0 to 1) as shared values; they are 0 until it scrolls                                                                                                                                                            |
| `useInView({ scroll?, amount?, margin?, repeat? })`                      | `{ isInView, props }`: whether the element is in view, and the props to put on it (`ref`, `onLayout`, and `data-umber-in-view` once it is, or, with `repeat`, while it is). `amount` is `'some'`, `'all'` or a share; `margin` is a number of pixels                                                         |
| `useTimelineProgress(timeline, scroll, range?)`                          | `{ progress, props }`: the progress of an animation over `scroll()` or `view()`, with the ranges of the web, as a shared value                                                                                                                                                                               |
| `useLayoutTransition({ duration, easing?, delay?, isOptional?, prop? })` | `{ layout }` (or `prop`'s name), the library's `LinearTransition` with that timing (opaque from `/layout`), from the configured driver (no props without one): spread it on each element whose frame changes ([A size that pushes content](../../../docs/motion.md#one-source-for-the-web-and-react-native)) |

```text
useMotionValue(initial: number | percentage): shared value
useSpringValue(source, { stiffness, damping, mass }): shared value
useTransformValue(compute): derived value
useAnimate(): (value, to, { duration, delay?, easing? }) => { stop(), finished }
useToggle(isOn?: boolean): [isOn, toggle, props]
useScrollProgress({ axis? }?): { ref, onScroll, axis, offset, progress }
useInView({ scroll?, amount?, margin?, repeat? }?): { isInView, props }
useTimelineProgress(timeline, scroll, range?): { progress, props }
useLayoutTransition({ duration, easing?, delay?, isOptional?, prop? }): { layout }
```

- Defaults of `animate`: `delay` 0, `easing` `linear`. `duration` is milliseconds, required.
- Defaults of `useScrollProgress`: `axis` is vertical; `'x'` and `'inline'` are horizontal.
- Defaults of `useInView`: `scroll` is the window, `amount` `'some'`, `margin` 0, `repeat` `false`.
- `useTimelineProgress`: `range` is `{ start: 'normal', end: 'normal' }` by default.
- `useToggle`: `isOn` is `false` by default.
- [`useLayoutTransition`](useLayoutTransition.docs.md): its defaults are on its page.

`useSpringValue` throws a `RangeError` for a stiffness or mass that is not above 0 and a damping below 0. The `animate` of `useAnimate` throws a `TypeError` for an easing that is not one. `useTimelineProgress` throws a `TypeError` for a timeline that is not a `scroll()` or `view()` one. The others throw nothing of their own.

**The model.** The element is measured against its scroll view (or the window) each time it lays out, on the UI thread, and its place in the scrolled content is kept. After that a scroll frame reads the offset and subtracts it: nothing is measured on a scroll. The geometry is the web's: `cover`, `entry`, `exit`, `contain` and percentages (`entry-crossing` and `exit-crossing` are read as `entry` and `exit`), and a scroll timeline is the share of the scrollable length.

Types: `Cache`, `LivePercent`, `LiveValue`, `ToggleProps`, `NativeAmount`, `NativeAnimate`, `NativeAnimateControls`, `NativeAnimateOptions`, `NativeSpringOptions`, `InViewProps`, `MeasuredProps`, `NativeInView`, `NativeInViewOptions`, `NativeRef`, `ScrollProgress`, `ScrollProgressOptions`, `TimelineProgress`, `NativeLayoutTransitionOptions`, `NativeLayoutTransitionProps`.

## Examples

From `packages/react-native/src/motionTriggers.docs.test.tsx`, a toggle (the transition runs through the binding's driver):

```tsx
const Card = styled(View, { name: 'Card' })({
  opacity: 1,
  ...on('toggle', { opacity: 0.6 }, { duration: 200 }),
})

function Panel() {
  const [, toggle, props] = useToggle()
  return <Card {...props} onPress={toggle} />
}
```

A scroll view, an element that knows whether it is in view, and a value that follows its way through the scroll view (`Animated` is the default export of `react-native-reanimated`):

```tsx
const Fade = styled(View, { name: 'Fade' })({ height: 120 })

function Screen() {
  const scroll = useScrollProgress()
  const { isInView, props: inViewProps } = useInView({ scroll, amount: 0.5 })
  const { progress, props } = useTimelineProgress(view(), scroll, {
    start: 'entry 0%',
    end: 'cover 50%',
  })
  return (
    <Animated.ScrollView ref={scroll.ref} onScroll={scroll.onScroll} scrollEventThrottle={16}>
      <Fade {...props} style={{ opacity: progress }} />
      <Fade {...inViewProps} testID={isInView ? 'in' : 'out'} />
    </Animated.ScrollView>
  )
}
```

## Limits

- On React Native, `on('enter')` plays again at each entry with `repeat` but does not play backwards when the element leaves; it needs `useInView` on the element, and it is told wrong where an element moves with no layout (a transform, a scroll view inside another). Timelines in a style, ranges in a style and named timelines are web only: `useTimelineProgress` gives a `scroll()` or `view()` timeline as a value, without the axis or inset of its text, the source of `scroll()`, or the difference between the crossing ranges and `entry` and `exit`. `useSpringValue` has no `restDelta` or `restSpeed`, and follows the library's spring, not `stepSpring`. None of this has run on a device.
