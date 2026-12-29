# nativeLayout.ts

## What it does

`useLayoutTransition({ duration, easing = 'ease', delay, isOptional, prop = 'layout' })` gives `{ [prop]: value }`: the layout transition that
the configured animation driver makes with that timing, or no props without a driver. It is exported by
`@umber-style/motion/react-native/layout`, on React Native by `@umber-style/motion/react-hybrid/layout`,
and re-exported by the `react-native` and `react-hybrid` entries.

## Why it exists

A size that pushes content animates on the web by the grid tracks of the parent. React Native has no grid,
and transitioning `width` or `height` lays the screen out on every frame. So on a phone the style changes
the size at once, and the platform animates from the old frame to the new one.

## The model

- **One builder for one set of options.** `useMemo` is keyed by the options as JSON text, with the defaults
  written in, so an `easing` object written again in each render is the same key, and `layout` keeps its
  identity while the options do. Changed options make a new builder; the library registers it in
  `getSnapshotBeforeUpdate` when the identity changes (`AnimatedComponent.native.tsx` of 4.8.1), so it runs
  for that update. One result may be spread on several elements.
- **The easing is motion's.** `createLayoutEasing` (`nativeEasing.ts`) samples `evaluate`, so a spring or a
  bounce runs the web's curve over `duration`. The library's `springify()` is not used: it picks its own
  time, so the two platforms would differ.
- **The web build of a React Native app** (#353). There the library moves an element with a CSS animation
  and calls no easing function: it takes one of its own named easings, or a value with `factory` and
  `bezier`, which it writes as `cubic-bezier()`, and else runs linear with a warning
  (`layoutReanimation/web/Easing.ts`). So a cubic bezier is handed over with both (`createLayoutEasing`).
  The two names are what that path reads, not the library's documented API: checked in 4.9.0 only.
- **The mark.** The builder carries `Symbol.for('umber-style.layout-transition')`. The binding
  (`@umber-style/react-native`, `styled/liveStyle.ts`) renders the animated form of a component given a
  marked `layout`. The two share the key and no import. The mark is `false` with `isOptional`, and the
  binding then says nothing where it cannot run the transition.
- **The name** (#316). `prop` is the name of the returned prop, for a component whose own `layout` prop means
  something else. A name other than `layout` is added to the core's shared state
  (`motion.layout-transition-props@1`), where the binding reads which props to look at besides `layout`:
  never every prop. The type follows the name (`NativeLayoutTransitionProps<Name>`); `NoInfer` on the return
  keeps TypeScript from taking the name from the element the value is spread on.
- **The library comes from the driver.** The module imports nothing of `react-native-reanimated` or
  `react-native-worklets`, in code or in types (the easing worklet is plain code), so a library may call the hook
  in an app that has neither. The `react-native` and `react-hybrid` entries still import the library for
  their other hooks, so the subpaths above are the ones that stay free of it.
- **Where the driver is read.** First the `animated` of `configure`'s stored options
  (`readConfigurationOptions`), so it follows them: there at the call, before the default style is made;
  unchanged by a second call that is ignored; gone when one that replaces them gives none. Else the one a
  `createStyle(theme, { animated })` noted in the record beside them (`readConfigurationUse().layoutDriver`,
  a name shared with `@umber-style/react-native` and no import), so a `configure` with no `animated` does not
  switch off another styling's driver. `resetForTests` clears both (#314).
- **Without a driver** there are no props, and development warns once. `isOptional` is for a caller to whom
  that is no mistake, such as a library whose component an app uses with no driver on purpose.
- **Reduced motion** is the library's: a layout builder defaults to the system setting
  (`ReduceMotion.System`), which 4.8.1 reads once as it loads (`ReducedMotion.native.ts`) and
  `<ReducedMotionConfig>` can overwrite. The hook sets nothing. Read in the source, not seen on a device.

```mermaid
flowchart TD
  render["a render with new options"] --> configured{"animated in configure's options?"}
  configured -->|"yes"| build
  configured -->|"no"| found{"a driver noted by createStyle?"}
  found -->|"no"| none["no props; development warns once unless isOptional"]
  found -->|"yes"| build["driver.layoutTransition({ duration, easing worklet, delay })<br/>a cubic bezier also has bezier and factory"]
  build --> mark["marked: { layout }, kept while the options are the same"]
  mark --> binding["binding: a marked layout prop renders the animated form"]
```

## Limits

- Only a mock of the library ran it (the binding's `layoutTransition.test.tsx`; `nativeLayout.test.tsx`
  uses a stand-in driver), which runs no layout animation; a device did not.
- A component that first renders before any driver is configured keeps no props until its options change
  or it mounts again.
- On `@umber-style/motion/react-native/layout` the type of `layout` is opaque (`NativeLayoutTransition`),
  so that the declarations type-check with no library installed (#315; `smoke:packed` checks it with
  `skipLibCheck` off). It is therefore not the library's builder type: from that subpath, TypeScript does not
  take it as the `layout` of the library's own animated components, or of `styled` over one. The
  `react-native` entry gives the same hook with the library's type (`react-native.md`).
- On the web build of a React Native app only a cubic bezier runs with its curve; `steps()`, `linear()`
  stops, spring, bounce, wiggle and overshoot run linear there. The library moves the element with
  `translate` and `scale` there, so its children stretch during the move. Read in the source, not run in a
  browser.
- Entering and exiting animations are not part of it.
