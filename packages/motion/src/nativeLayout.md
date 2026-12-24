# nativeLayout.ts

## What it does

`useLayoutTransition({ duration, easing = 'ease', delay })` gives `{ layout }`: the layout transition that
the configured animation driver makes with that timing, or no props without a driver. It is exported by
`@umber-style/motion/react-native/layout`, on React Native by `@umber-style/motion/react-hybrid/layout`,
and re-exported by the `react-native` and `react-hybrid` entries.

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
- **The library comes from the driver.** The module imports nothing of `react-native-reanimated` or
  `react-native-worklets` at load (the library's name is in a type import only; the easing worklet is
  plain code), so a library may call the hook in an app that has neither. The binding puts the driver of
  `configure({ animated })` or `createStyle(theme, { animated })` in the core's shared state under
  `motion.layout-transition@1`; the two packages share that key and no import. The `react-native` and
  `react-hybrid` entries still import the library for their other hooks, so the subpaths above are the
  ones that stay free of it.
- **Without a driver** there are no props, and development warns once.
- **Reduced motion** is the library's: a layout builder follows the system setting it read when the app
  started.

```mermaid
flowchart TD
  first["first render"] --> found{"a driver configured?"}
  found -->|"no"| none["no props, warns once in development"]
  found -->|"yes"| build["driver.layoutTransition({ duration, easing worklet, delay })"]
  build --> mark["marked: { layout }, kept for the life of the component"]
  mark --> binding["binding: a marked layout prop renders the animated form"]
```

## Limits

- Only a mock of the library ran it (the binding's `layoutTransition.test.tsx`; `nativeLayout.test.tsx`
  uses a stand-in driver), which runs no layout animation; a device did not.
- A component that first renders before any driver is configured keeps no props until it mounts again.
- The type of `layout` names the library's, so type-checking its declarations with `skipLibCheck` off
  needs the library's types.
- Entering and exiting animations are not part of it.
