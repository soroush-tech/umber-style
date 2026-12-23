# nativeLayout.ts

## What it does

`useLayoutTransition({ duration, easing = 'ease', delay })` gives `{ layout }`: the `LinearTransition` of
the animation library with that timing. It is exported by `@umber-style/motion/react-native`, and behind
the same name of `@umber-style/motion/react-hybrid` on React Native.

## Why it exists

A size that pushes content animates on the web by the grid tracks of the parent. React Native has no grid,
and transitioning `width` or `height` lays the screen out on every frame. So on a phone the style changes
the size at once, and the platform animates from the old frame to the new one.

## The model

- **The builder is made once**, from the options of the first render (`useState`), so `layout` keeps its
  identity and the element keeps its type. One result may be spread on several elements.
- **The easing is motion's.** `createEasingWorklet` (`nativeEasing.ts`) samples `evaluate`, so a spring or a
  bounce runs the web's curve over `duration`. The library's `springify()` is not used: it picks its own
  time, so the two platforms would differ.
- **The mark.** The builder carries `Symbol.for('umber-style.layout-transition')`. The binding
  (`@umber-style/react-native`, `styled/liveStyle.ts`) renders the animated form of a component given a
  marked `layout`. The two share the key and no import.
- **No driver.** The library is imported directly, as `nativeValues.ts` does.
- **Reduced motion** is the library's: a layout builder follows the system setting it read when the app
  started.

```mermaid
flowchart TD
  first["first render"] --> build["LinearTransition.duration().easing(worklet)"]
  build --> late{"delay above 0?"}
  late -->|"yes"| delayed[".delay(delay)"]
  late -->|"no"| mark
  delayed --> mark["marked: { layout }, kept for the life of the component"]
  mark --> binding["binding: a marked layout prop renders the animated form"]
```

## Limits

- Only a mock of the library ran it (`nativeLayout.test.tsx`, and the binding's `layoutTransition.test.tsx`),
  which runs no layout animation; a device did not.
- Entering and exiting animations are not part of it.
