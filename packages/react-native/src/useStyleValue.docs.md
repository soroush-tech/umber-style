# useStyleValue()

A value that a style reads and that changes with no render: a slider's thumb, a progress bar, a scroll position.

## API

```text
import { useStyleValue } from '@umber-style/react-native'

useStyleValue(initial: number): [NativeStyleValue<number>, set]
useStyleValue(initial: `${number}%`): [NativeStyleValue<`${number}%`>, set]
```

With [the animated entry](animated.docs.md) the value is a shared value of react-native-reanimated, which the library applies to the view on the UI thread. `NativeStyleValue<V>` has its shape, so it and the library's `SharedValue<V>` are assignable both ways. There is no unit argument. Anything but a finite number or a percentage is a `TypeError`. `UseStyleValue` is the type of the hook.

Put the value in the `style` prop of a styled component, at a top-level key or as a value in an item of `transform`. The setter is the value's own `set`, the same function in every render: it takes a value, a function of the previous value, or an animation such as `withTiming(40)`. The component renders the animated form of its component for that render; a component given a value in one render and none in the next mounts its element again. The check looks through lists, the top-level keys of an object and the items of `transform`, and finds a value by its flag, never by reading its number. A side of a `dir()` value of `@umber-style/rtl` is looked at too, at a top-level key and in an item of `transform`: `{ marginLeft: dir({ ltr: left, rtl: 0 }) }`. So is the value `keep()` of that package holds, alone or a list of `transform`: `{ transform: keep([{ translateX: left }]) }`. A `Pressable` given one gets a list `style`.

Unlike `useState`, the setter renders nothing. Read the number with `get()` or `value` in an event handler or a worklet, never while rendering. The value is not a number: the helpers of arithmetic throw for it, and the library's `useDerivedValue` does that.

With no animated entry it still works, as a plain value that renders the component that called the hook once for each set (once for a batch). The setter then takes a value or a function and keeps the kind (else a `TypeError`), and `addListener`, `removeListener` and `modify`, which only the library has, throw a message that says how to turn the entry on, and an animation such as `withTiming` is not a value it takes.

## Examples

A thumb that moves at each press:

```tsx
const Thumb = styled(View)({ position: 'absolute', width: 24, height: 24 })

function Slider() {
  const [left, setLeft] = useStyleValue(10)
  return (
    <Pressable onPress={() => setLeft((previous) => previous + 5)}>
      <Thumb style={{ left }} />
    </Pressable>
  )
}
```

## Limits

- Numbers and percentages only: a colour is not a case.
- Only the `style` prop is looked through: a function `style` (a `Pressable`'s), a sheet entry and a state, media or theme-condition part that hold the value are not seen.
- The result of the library's `useAnimatedStyle` is not detected. Give a value of `useDerivedValue`, or use `styled(Animated.View)`.
- A `Pressable` whose styles name `pressed` and that is given a shared value does not track the press for that render.
- With no animated entry, a shared value of the library in `style` is left as it is, with no warning.
- Run against the library's official mock, in a test; a device did not run it.
- Through `@umber-style/react-hybrid` only `{ left }`, `get()` and the setter are typed.
