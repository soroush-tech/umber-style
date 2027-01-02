# nativeValues.ts

## What it does

The value hooks of `@umber-style/motion/react-native`, over the animation library's shared values:
`useMotionValue`, `useSpringValue`, `useTransformValue` and `useAnimate`. They have the names and the
shape of those of `motion/react`, minus what React Native has no use for.

## The model

- **A value is a shared value.** The React Native binding already puts a shared value in a style
  (`useStyleValue`, and any `style` with one in it renders the animated form of its component), so the
  hooks return shared values and nothing wraps them. Changing one renders nothing.
- **No cache, no `useCache`, no `useId`.** The web hosts a value as a CSS variable in the nearest cache and
  names it from `useId` for the server. React Native has neither the cache nor the server, so a value is
  only made once for the component (`useSharedValue`) and the library frees it with the component.
- **Two sources of the maths, and why.** `useAnimate` follows the curve of the web exactly: the easing is
  `evaluate` sampled once (`nativeEasing.ts`) and read on the UI thread by `withTiming`. A spring is not
  done that way: it must keep its speed when its target moves, which needs a loop on each frame, and a
  loop that is always on is a cost for nothing. `useSpringValue` hands the same three numbers (stiffness,
  damping, mass) to the library's own spring, which solves the same damped oscillator and starts a new
  target from the speed it has. The two agree in kind, not to the last digit; `restDelta` and `restSpeed`
  have no equivalent (the library rests by an energy threshold of its own), so they are not options.
- **`compute` is a worklet.** `useTransformValue` hands it to `useDerivedValue`, which runs it on the UI
  thread: the author writes `'worklet'` as its first statement, as the library asks of any function it
  runs there. The web version reads at the first render only; this one runs again when a value it reads
  changes, as a derived value does.
- **`useAnimate` resolves on any end.** `finished` resolves when the animation completes, is cancelled or
  loses its value to another write, since the library calls its callback in all three; it never rejects.

```mermaid
flowchart TD
  subgraph "useAnimate"
    start["animate(value, to, { duration, delay, easing })"] --> table["createEasingWorklet(easing)"]
    table --> timing["withTiming (and withDelay) on the shared value"]
    timing --> finish["callback on the UI thread: scheduleOnRN(done)"]
    finish --> resolved["finished resolves, controls forgotten"]
    unmount["unmount"] --> stop["cancelAnimation each running one"]
  end
  spring["useSpringValue(source, physics)"] -->|first render| initial["the value of source: where it starts"]
  spring["useSpringValue(source, physics)"] --> react["reaction on source.value"] --> withSpring["withSpring(target, physics)"]
```
