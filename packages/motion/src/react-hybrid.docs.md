# Web and mobile hooks

One shape of each hook for the web and React Native, for a source that both share.

## API

`@umber-style/motion/react` and `@umber-style/motion/react-native` have the same names and different shapes: `useInView(ref)` gives a boolean on the web and `useInView(options)` gives props on React Native, `useMotionValue` gives a style value on one and a shared value on the other. A source that is shared between a web app and a React Native app, as `@umber-style/react-hybrid` is, cannot call either. `@umber-style/motion/react-hybrid` is the third entry: one shape for each hook, resolved by the `react-native` export condition (Metro and the bundlers of React Native set it), so the same import is the web's adapter in a browser and the React Native adapter in an app. It needs the peers of the platform it runs on, as the two entries do.

**What a hybrid app installs.** `@umber-style/motion`, plus `@umber-style/react` for the web and `@umber-style/react-native` (with `react-native-reanimated` and `react-native-worklets`) for the phone. They are optional peers of motion, so the app installs each itself. Without `@umber-style/react` the web import fails naming it, also under a strict install (pnpm with no hoisting).

The rule of the whole entry: **it accepts only what works on both platforms**. Where one platform has more, the entry does not; use the entry of the platform for that.

| Name                                            | Shape                                                                                                                                                                                                                               |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useMotionValue(initial)`                       | A value with `get()` and `set()`: `initial` is a number or a percentage as text (`'10%'`), and no `unit` or `cache` is given (the web takes its cache from the nearest `CacheProvider`)                                             |
| `useSpringValue(source, options)`               | A value to read that follows `source`: `options` is `{ stiffness, damping, mass }`, all three required                                                                                                                              |
| `useTransformValue(compute)`                    | A value to read, worked out by `compute`: a function that starts with `'worklet'` and reads values with `get()` (below)                                                                                                             |
| `useAnimate()`                                  | `animate(value, to, { duration, delay?, easing? })` for a value, which gives `{ stop(), finished }`; each run stops when the component unmounts. The web's `animate` of an element and its sequences stay web only                  |
| `useToggle(isOn?)`                              | The same on both: `[isOn, toggle, props]`                                                                                                                                                                                           |
| `useInView(options?)`                           | `{ isInView, props }`: spread `props` on the element. The options are `scroll`, `amount`, `margin` (a number of pixels) and `repeat`                                                                                                |
| `useScrollProgress(options?)`                   | The scroll position of a container: give its `ref` and `onScroll` to the container; `offset` and `progress` are values to read                                                                                                      |
| `useTimelineProgress(timeline, scroll, range?)` | `{ progress, props }` for a `scroll()` or `view()` timeline: a value to read, and the props to spread on the element of a `view()`                                                                                                  |
| `useLayoutTransition(options)`                  | Props to spread on each element whose frame changes: `options` is `{ duration, easing?, delay?, isOptional? }`. No props on the web ([A size that pushes content](../../../docs/motion.md#one-source-for-the-web-and-react-native)) |

```text
useMotionValue(initial: number | percentage): value
useSpringValue(source, { stiffness, damping, mass }): value to read
useTransformValue(compute: () => number): value to read
useAnimate(): (value, to, { duration, delay?, easing? }) => { stop(), finished }
useToggle(isOn?: boolean): [isOn, toggle, props]
useInView({ scroll?, amount?, margin?, repeat? }?): { isInView, props }
useScrollProgress({ axis? }?): { ref, onScroll, axis, offset, progress }
useTimelineProgress(timeline: string, scroll, range?): { progress, props }
useLayoutTransition({ duration, easing?, delay?, isOptional?, prop? }): props
```

Defaults: `useToggle` starts off; `useInView` takes `amount` `'some'`, `margin` 0 and `repeat` `false`; `useScrollProgress` is vertical; the `range` of `useTimelineProgress` is `normal` to `normal`; the `delay` of `animate` is 0 and its `easing` `linear`; [`useLayoutTransition`](useLayoutTransition.docs.md) has its own on its page.

`useSpringValue` throws a `RangeError` for a stiffness or mass that is not above 0 and a damping below 0. The `animate` of `useAnimate` throws a `TypeError` for an easing that is not one. `useTimelineProgress` throws a `TypeError` for a timeline that is not a `scroll()` or `view()` one. The others throw nothing of their own.

A value of this entry has `get()` and `set()` and nothing else: no `.value`, no `jump`, no `on`. Put it in the `style` of a styled component of `@umber-style/react-hybrid`, where it is a property value, or read it with `get()`. That is how the types enforce the rule: a `.value` is a type error on both platforms.

**`useTransformValue` in shared code.** React Native runs `compute` on the UI thread as a worklet, and the web runs it as plain JavaScript. So in shared code `compute` starts with the `'worklet'` directive, reads values with `get()` only and uses plain maths (`Math.*` and functions of the same file that start with `'worklet'`). Three checks hold you to it: the types have no `.value`; the rule [`hybrid-transform`](../../../docs/linting.md#hybrid-transform) of `@umber-style/eslint-plugin` (in `recommended`) reports a function with no directive, with a fix that adds it, and a call that cannot run on the UI thread; and in development the web entry warns once when the directive is missing, because the web does not need it and a source that works there would fail on a device.

**Scroll, on both.** On React Native `useScrollProgress`, `useInView` and `useTimelineProgress` run on the UI thread. On the web the entry runs them in JavaScript: a callback ref and `onScroll` on the container, one write for each frame, and for a `view()` the element's box read with `getBoundingClientRect` in that frame; `useInView` uses an `IntersectionObserver`, with `scroll` as its root and `margin` as `'<n>px'`. That is main-thread work where a CSS timeline in a style is not, so for a page that is for the web only write `scroll()` or `view()` in a style ([Timelines](scroll.docs.md#timelines)) and leave these hooks to the source that is shared. A named timeline is a `TypeError`: it is a style of the web.

Types: `Cache`, `LivePercent`, `LiveValue`, `ToggleProps`, `SharedPercent`, `SharedStyleValue`, `HybridLayoutTransition`, `HybridLayoutTransitionOptions`, `HybridLayoutTransitionProps`, `HybridPercent`, `HybridValue`, `HybridReadonlyValue`, `HybridSpringOptions`, `HybridAnimateOptions`, `HybridAnimateControls`, `HybridAnimate`, `HybridRef`, `HybridScrollHandler`, `HybridScrollOptions`, `HybridScroll`, `HybridMeasuredProps`, `HybridInViewProps`, `HybridInViewOptions`, `HybridInView`, `HybridTimelineProgress`.

## Examples

One source for both, from `packages/react-hybrid/src/motionHybrid.test.tsx`, which renders it on the web binding and on the React Native binding (the example leaves out its imports: the hooks come from `@umber-style/motion/react-hybrid`, and `Pane` and `Bar` are styled components of `@umber-style/react-hybrid`):

```tsx
const {
  useAnimate,
  useInView,
  useMotionValue,
  useScrollProgress,
  useSpringValue,
  useTransformValue,
} = hooks

function Meter() {
  const scroll = useScrollProgress()
  const { isInView, props } = useInView({ scroll, amount: 0.5, margin: 20 })
  const target = useMotionValue(0)
  const eased = useSpringValue(target, { stiffness: 220, damping: 26, mass: 1 })
  const opacity = useTransformValue(() => {
    'worklet'
    return Math.min(eased.get() + 0.25, 1)
  })
  const animate = useAnimate()
  return (
    <Pane ref={scroll.ref} onScroll={scroll.onScroll}>
      <Bar {...props} style={{ opacity }} />
      <Bar testID={isInView ? 'in' : 'out'} onPress={() => animate(target, 1, { duration: 300 })} />
    </Pane>
  )
}
```

## Limits

- The web half of `@umber-style/motion/react-hybrid` is checked from the packed tarballs under a strict install (pnpm, no hoisting); its React Native half only with hoisting, over stand-ins of `react-native` and Reanimated.
- `@umber-style/motion/react-hybrid` was checked in jsdom on the web (React 19, with a stand-in for `IntersectionObserver`), in Chromium for the scroll of the web (`packages/motion/src/hybridScroll.browser.test.tsx`), and on the React Native side with the animation library's mock and stand-ins for its hooks; it was not run on a device. Its types compile under both export conditions. It takes only what both platforms do: the web's options of `useMotionValue` (`unit`, `cache`), `useSpringValue` (`restDelta`, `restSpeed`) and `useInView` (a CSS `margin`, a `root` element) and the element form of `animate` are not in it, and a `margin` is pixels. The web's scroll hooks run in JavaScript, on the main thread, one write for each frame; the directive `'worklet'` is checked by a lint rule and a development warning, not by the types, and the warning reads the text of the function, so a build that rewrites it away (a minifier that drops directives) loses it. `useInView` waits for the container of `scroll` to render before it listens.
