# liveStyle.ts

## What it does

Two things that belong together: `createUseStyleValue(motion)`, which makes the `useStyleValue` of one
styling, and `hasLiveValue(style, motion)`, which says whether the `style` prop of one render holds a shared
value of the animation library.

`useStyleValue(initial)` returns `[value, setValue]`. `value` is the library's own shared value, made by
`motion.useValue` (its `useSharedValue`); `setValue` is that value's own `set`, read once with
`useState(() => value.set)` so that it is the same function in every render. `initial` is a finite number or
a percentage text (`'50%'`); anything else is a `TypeError`. A set is the library's: a value, a function of the
previous one, or an animation such as `withTiming(...)`.

## Why it exists

On the web a value that changes every frame is a CSS variable, because a class per value is costly. React
Native has no variables, but it has the thing made for this: a shared value, which the library applies to a
view on the UI thread with no render. So the names are the same on both platforms (`useStyleValue`, the
pair), and what is behind them is the library's. The component that receives a shared value in its `style`
must be an animated one, which is what `hasLiveValue` decides, for the render and not for the component.

## The logic

```mermaid
flowchart TD
  make["createUseStyleValue(motion)"] --> entry{"motion given? (the animated entry)"}
  entry -->|"no"| throwHook["a hook that throws an Error that says how to turn the entry on"]
  entry -->|"yes"| hook["useStyleValue(initial)"]
  hook --> valid{"a finite number or a percentage?"}
  valid -->|"no"| typeError["TypeError"]
  valid -->|"yes"| shared["value = motion.useValue(initial)"]
  shared --> setter["set = useState(() => value.set): read once"]
  setter --> pair["[value, set]"]
  walk["hasLiveValue(style, motion)"] --> hasMotion{"motion given?"}
  hasMotion -->|"no"| no["false: nothing else is done"]
  hasMotion -->|"yes"| shape{"the style is..."}
  shape -->|"a list"| each["each item, nested"]
  shape -->|"a shared value itself, or not an object"| no
  shape -->|"an object"| keys["each top-level value: motion.isValue?"]
  keys --> tr{"the key transform, a list?"}
  tr -->|"yes"| items["each value of each item: motion.isValue?"]
```

## What it guarantees

- A shared value is found by `motion.isValue`, which reads a flag; the walk never reads `.value`, which the
  library warns about during a render.
- Nothing is walked deeper than a list, the top-level keys and the items of `transform`.
- The throwing hook calls no hook before it throws, and which hook a styling has is decided once, when it is
  made, so the order of hooks of a component never changes.
- Without `motion`, `hasLiveValue` is one `undefined` check.

## Decisions

- The value is the library's, not a wrapper: nothing to convert, and the library's own hooks
  (`useDerivedValue`, `useAnimatedStyle`) take it as they take any. Arithmetic on it is `useDerivedValue`;
  the helpers of `../native/calc.ts` refuse it, as they refuse any object.
- No unit argument: a number is a number and a percentage is text, which a native style takes as it is.
- Colours are not a case (a shared value of a colour string is not checked here).
- Not walked: the result of `useAnimatedStyle` (put such a style in `styled(Animated.View)` or use
  `useDerivedValue`), a function style, a sheet entry. A `Pressable` that names `pressed` and is given a
  value does not track the press (its style is a list).
- A component that is given a value in one render and none in the next is another element in the next: the
  animated form is another component, and React mounts it again.

## Limits

- Only the library's official mock ran it (`liveStyle.test.tsx`); a device did not.
